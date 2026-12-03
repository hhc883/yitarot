import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const OUT_DIR = path.resolve(process.cwd(), 'scratch/kb-v2-test');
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
  'src/lib/kb-v2/liuyao/facts.ts',
];

for (const f of files) {
  transpileFile(f);
}

const { buildReadingFromLines } = await import(
  pathToFileURL(path.join(OUT_DIR, 'metaphysics/iching.js')).href
);
const { buildLiuYaoFactSheet } = await import(
  pathToFileURL(path.join(OUT_DIR, 'kb-v2/liuyao/facts.js')).href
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
// 场景 1：缺亲排伏神（风天小畜 111011 测事业，巽宫缺官鬼酉金，伏于三爻辰土下，土生金为飞生伏）
// ---------------------------------------------------------------------------
{
  const reading = buildReadingFromLines(
    makeLines('111011', []),
    makeTimeInfo({ monthZhi: '酉', dayGan: '己', dayZhi: '巳', xunKong: '戌亥' })
  );
  const sheet = buildLiuYaoFactSheet(reading, {
    topic: 'career',
    topicLabelZh: '职场与事业',
    primaryYongShen: ['官鬼'],
    secondaryYongShen: ['父母'],
    timeScale: 'medium_term',
    reason: 'test',
    confidence: 'high',
  });

  assert.equal(sheet.yongShenAssessment.appearsInChart, false, '风天小畜不应明现官鬼');
  assert.ok(sheet.patterns.includes('yong-shen-bu-xian'), '应标出 yong-shen-bu-xian');
  assert.ok(sheet.yongShenAssessment.hiddenFuShen, '应排出 hiddenFuShen');
  assert.equal(sheet.yongShenAssessment.hiddenFuShen.lineIndex, 3, '官鬼应伏于三爻');
  assert.equal(sheet.yongShenAssessment.hiddenFuShen.fuShen.relative, '官鬼');
  assert.equal(sheet.yongShenAssessment.hiddenFuShen.fuShen.branch, '酉');
  assert.equal(sheet.yongShenAssessment.hiddenFuShen.fuShen.element, '金');
  assert.equal(
    sheet.yongShenAssessment.hiddenFuShen.fuShen.flyToFuRelation,
    '飞生伏',
    '三爻辰土生伏神酉金，应为飞生伏'
  );
  assert.equal(sheet.yongShenAssessment.hiddenFuShen.isUsable, true, '酉月得月令临且飞生伏，伏神可用');
  console.log('✓ 场景 1：缺亲排伏神验证通过');
}

// ---------------------------------------------------------------------------
// 场景 2：贪生忘克（乾为天 111111，初爻子水子孙与五爻申金兄弟同动求财）
// ---------------------------------------------------------------------------
{
  const reading = buildReadingFromLines(
    makeLines('111111', [1, 5]),
    makeTimeInfo({ monthZhi: '寅', dayGan: '甲', dayZhi: '子', xunKong: '戌亥' })
  );
  const sheet = buildLiuYaoFactSheet(reading, {
    topic: 'finance',
    topicLabelZh: '求财与投资',
    primaryYongShen: ['妻财'],
    secondaryYongShen: ['子孙'],
    timeScale: 'medium_term',
    reason: 'test',
    confidence: 'high',
  });

  assert.ok(sheet.patterns.includes('tan-sheng-wang-ke'), '兄动与子动同发求财，应标出 tan-sheng-wang-ke');
  assert.equal(sheet.lines[0].role, '元神', '初爻子水为妻财之元神');
  assert.equal(sheet.lines[4].role, '忌神', '五爻申金为妻财之忌神');
  console.log('✓ 场景 2：贪生忘克验证通过');
}

// ---------------------------------------------------------------------------
// 场景 3：助鬼伤身（巽为风 011011，世爻上爻卯木，三爻酉金官鬼克世，初爻丑土妻财与五爻巳火子孙同动）
// ---------------------------------------------------------------------------
{
  const reading = buildReadingFromLines(
    makeLines('011011', [1, 3, 5]),
    makeTimeInfo({ monthZhi: '酉', dayGan: '庚', dayZhi: '申', xunKong: '子丑' })
  );
  const sheet = buildLiuYaoFactSheet(reading, {
    topic: 'career',
    topicLabelZh: '职场与事业',
    primaryYongShen: ['官鬼'],
    secondaryYongShen: ['父母'],
    timeScale: 'medium_term',
    reason: 'test',
    confidence: 'high',
  });

  assert.ok(sheet.patterns.includes('zhu-gui-shang-shen'), '官鬼克世且财子同动，应标出 zhu-gui-shang-shen');
  console.log('✓ 场景 3：助鬼伤身验证通过');
}

// ---------------------------------------------------------------------------
// 场景 4：三合局与月破/真空/假空区分
// ---------------------------------------------------------------------------
{
  // 乾为天 111111：初爻子水动，三爻辰土动，申月（月破寅），甲申日（旬空午未）
  // 1) 三合局：初爻子 + 三爻辰 + 日辰申 => 申子辰合成水局
  // 2) 月破：二爻寅木被申月冲 => isMonthBreak = true
  // 3) 真空 vs 假空：
  //    把月建设为寅（春月），甲申日旬空午未 -> 未土在寅月死且无日生扶（假定卦中看辰戌未土）
  const readingSanHe = buildReadingFromLines(
    makeLines('111111', [1, 3]),
    makeTimeInfo({ monthZhi: '申', dayGan: '甲', dayZhi: '申', xunKong: '午未' })
  );
  const sheetSanHe = buildLiuYaoFactSheet(readingSanHe, {
    topic: 'finance',
    topicLabelZh: '求财与投资',
    primaryYongShen: ['妻财'],
    secondaryYongShen: ['子孙'],
    timeScale: 'medium_term',
    reason: 'test',
    confidence: 'high',
  });

  assert.ok(sheetSanHe.patterns.includes('san-he-ju'), '应探测到三合局');
  assert.equal(sheetSanHe.sanHeBureaus[0].resultElement, '水');
  assert.equal(sheetSanHe.sanHeBureaus[0].nameZh, '申子辰合成水局');
  assert.equal(sheetSanHe.lines[1].isMonthBreak, true, '二爻寅木在申月应为月破');
  assert.ok(sheetSanHe.patterns.includes('month-break'), '主用神妻财寅木临月破，应标出 month-break');

  // 真空测试：春月(寅)甲戌日? 甲午日旬空辰巳 -> 乾为天三爻辰土在寅月(死)旬空且无日生扶 -> 真空
  // 假空测试：同盘面四爻午火，若旬空午未(甲申日)，午火在寅月(相)旬空 -> 非真空
  const readingVacuum = buildReadingFromLines(
    makeLines('111111', []),
    makeTimeInfo({ monthZhi: '寅', dayGan: '甲', dayZhi: '申', xunKong: '辰巳' })
  );
  const sheetVacuum = buildLiuYaoFactSheet(readingVacuum, {
    topic: 'exam',
    topicLabelZh: '考试与证照',
    primaryYongShen: ['父母'],
    secondaryYongShen: ['官鬼'],
    timeScale: 'short_term',
    reason: 'test',
    confidence: 'high',
  });
  // 乾为天三爻辰土父母：寅月春土死，旬空辰巳，甲申日日生? 申金为土之子孙(泄土非生土)，故无生扶 -> 真空！
  assert.equal(sheetVacuum.lines[2].isXunKong, true, '三爻辰土应为旬空');
  assert.equal(sheetVacuum.lines[2].isVacuumKong, true, '春土休囚无救且旬空，应判为真空');

  // 假空测试：寅月甲申日改为甲申日旬空午未，看四爻午火在寅月为相（旺相）
  const readingFakeKong = buildReadingFromLines(
    makeLines('111111', []),
    makeTimeInfo({ monthZhi: '寅', dayGan: '甲', dayZhi: '申', xunKong: '午未' })
  );
  const sheetFakeKong = buildLiuYaoFactSheet(readingFakeKong, {
    topic: 'career',
    topicLabelZh: '职场与事业',
    primaryYongShen: ['官鬼'],
    secondaryYongShen: ['父母'],
    timeScale: 'medium_term',
    reason: 'test',
    confidence: 'high',
  });
  assert.equal(sheetFakeKong.lines[3].isXunKong, true, '四爻午火应为旬空');
  assert.equal(sheetFakeKong.lines[3].isVacuumKong, false, '寅月午火得月生为相，应为假空而非真空');
  console.log('✓ 场景 4：三合局与月破/真空/假空验证通过');
}

console.log('\n全部 4 组六爻 v2 事实引擎测试通过！');
