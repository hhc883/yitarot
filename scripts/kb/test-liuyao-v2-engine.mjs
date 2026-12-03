import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const OUT_DIR = path.resolve(process.cwd(), 'scratch/kb-v2-engine-test');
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
const { analyzeLiuYaoV2 } = await import(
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
// 场景 1：考试场景（“这次考研复试能不能过？”）
// ---------------------------------------------------------------------------
{
  const reading = buildReadingFromLines(
    makeLines('111111', []),
    makeTimeInfo({ monthZhi: '辰', dayGan: '甲', dayZhi: '午', xunKong: '辰巳' })
  );
  const bundle = analyzeLiuYaoV2('这次考研复试能不能过？', reading);

  assert.equal(bundle.facts.route.topic, 'exam', '应路由到 exam');
  assert.deepEqual(bundle.facts.route.primaryYongShen, ['父母'], '考试主用神应为父母');
  assert.equal(bundle.facts.route.timeScale, 'short_term', '含“这次”应判为 short_term');
  assert.ok(bundle.allowedRefs.length > 0, '应生成 allowedRefs');
  assert.equal(bundle.allowedRefs[0], 'LY-01', '首个编号应为 LY-01');
  assert.ok(bundle.adjudicationPromptBlock.includes('[LY-01]'), 'Prompt 块应包含 [LY-01]');
  assert.ok(bundle.ontologySlice.includes('考试与证照'), '象意切片应包含考试场景焦点');
  assert.ok(bundle.ontologySlice.includes('考卷试题'), '象意切片应包含父母在考试场景的映射');
  console.log('✓ 场景 1：考试场景全链路验证通过');
}

// ---------------------------------------------------------------------------
// 场景 2：健康逢六冲特例覆写（“最近突发感冒发烧，多久能好？” + 六冲卦）
// ---------------------------------------------------------------------------
{
  // 乾为天 111111 为六冲卦
  const reading = buildReadingFromLines(
    makeLines('111111', []),
    makeTimeInfo({ monthZhi: '寅', dayGan: '丙', dayZhi: '午', xunKong: '寅卯' })
  );
  const bundle = analyzeLiuYaoV2('最近突发感冒发烧，多久能好？', reading);

  assert.equal(bundle.facts.route.topic, 'health', '应路由到 health');
  assert.ok(bundle.facts.patterns.includes('liu-chong-gua'), '应探测到六冲卦');
  assert.ok(bundle.matchedOverrides.length >= 1, '应命中特例覆写');
  assert.equal(
    bundle.matchedOverrides[0].id,
    'ly.ov.01',
    '健康逢六冲卦必须命中 ly.ov.01 并排在 matchedOverrides 首位'
  );
  assert.ok(
    !bundle.matchedRules.some((r) => r.id === 'ly.r.sy.04'),
    'health 场景下应排除普通六冲断凶规则 ly.r.sy.04'
  );
  console.log('✓ 场景 2：健康逢六冲特例覆写验证通过');
}

// ---------------------------------------------------------------------------
// 场景 3：求财贪生忘克特例覆写（“这笔副业投资能回本赚钱吗？” + 兄子同动）
// ---------------------------------------------------------------------------
{
  // 乾为天 111111，初爻子水子孙与五爻申金兄弟同动
  const reading = buildReadingFromLines(
    makeLines('111111', [1, 5]),
    makeTimeInfo({ monthZhi: '寅', dayGan: '甲', dayZhi: '子', xunKong: '戌亥' })
  );
  const bundle = analyzeLiuYaoV2('这笔副业投资能回本赚钱吗？', reading);

  assert.equal(bundle.facts.route.topic, 'finance', '应路由到 finance');
  assert.deepEqual(bundle.facts.route.primaryYongShen, ['妻财'], '求财主用神应为妻财');
  assert.ok(
    bundle.matchedOverrides.some((ov) => ov.id === 'ly.ov.03'),
    '兄子同动求财必须命中 ly.ov.03（贪生忘克）'
  );
  console.log('✓ 场景 3：求财贪生忘克特例覆写验证通过');
}

// ---------------------------------------------------------------------------
// 场景 4：女占婚恋自动识别性别用神（“我和男朋友冷战了，还能复合吗？”）
// ---------------------------------------------------------------------------
{
  const reading = buildReadingFromLines(
    makeLines('000111', []),
    makeTimeInfo({ monthZhi: '卯', dayGan: '乙', dayZhi: '未', xunKong: '辰巳' })
  );
  const bundle = analyzeLiuYaoV2('我和男朋友冷战了，还能复合吗？', reading);

  assert.equal(bundle.facts.route.topic, 'love', '应路由到 love');
  assert.deepEqual(
    bundle.facts.route.primaryYongShen,
    ['官鬼'],
    '提及男朋友时主用神应自动锁定官鬼'
  );
  assert.equal(bundle.facts.yongShenAssessment.primaryRelative, '官鬼');
  console.log('✓ 场景 4：女占婚恋自动识别性别用神验证通过');
}

console.log('\n全部 4 组六爻 v2 全链路引擎测试通过！');
