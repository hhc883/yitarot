import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const OUT_DIR = path.resolve(process.cwd(), 'scratch/bazi-cases-test');
fs.mkdirSync(OUT_DIR, { recursive: true });

function transpileFile(srcRelative) {
  const fullPath = path.resolve(process.cwd(), srcRelative);
  let code = fs.readFileSync(fullPath, 'utf8');

  code = code.replace(/from\s+['"]@\/lib\/([^'"]+)['"]/g, (_m, p1) => {
    return `from '${pathToFileURL(path.join(OUT_DIR, p1 + '.js')).href}'`;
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
  return outPath;
}

transpileFile('src/lib/metaphysics/bazi-input.ts');
transpileFile('src/lib/storage/reading-history.ts');
transpileFile('src/lib/storage/account-bazi-cases.ts');

async function run() {
  const historyMod = await import(
    pathToFileURL(path.join(OUT_DIR, 'storage/reading-history.js')).href
  );
  const cloudMod = await import(
    pathToFileURL(path.join(OUT_DIR, 'storage/account-bazi-cases.js')).href
  );

  // 1. Mock window.localStorage for reading-history.ts
  const store = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
  };

  const legacyTarot = historyMod.saveReading({
    type: 'tarot',
    title: 'Legacy Tarot',
    summary: 'Tarot summary',
    fullContent: 'Tarot full content',
  });
  assert.ok(legacyTarot.id.startsWith('reading_'));

  const localBazi = historyMod.saveReading({
    id: 'bazi-case-1',
    type: 'bazi',
    title: 'Alice 1996',
    summary: 'BaZi summary',
    fullContent: 'BaZi full content',
    baziInput: {
      year: 1996,
      month: 8,
      day: 18,
      hour: 12,
      minute: 0,
      gender: 'female',
      sect: 2,
    },
  });
  assert.equal(localBazi.id, 'bazi-case-1');

  const updatedLocalBazi = historyMod.saveReading({
    id: 'bazi-case-1',
    type: 'bazi',
    title: 'Alice 1996 Updated',
    summary: 'BaZi summary v2',
    fullContent: 'BaZi full content v2',
    baziInput: localBazi.baziInput,
    pastExperiences: '2020年转行进入科技行业',
  });
  assert.equal(updatedLocalBazi.id, 'bazi-case-1');
  assert.equal(updatedLocalBazi.pastExperiences, '2020年转行进入科技行业');
  assert.equal(historyMod.getSavedReadings().length, 2);

  // 2. Duplicate case names are allowed; deduplication is by id only
  const secondSameTitleLocal = historyMod.saveReading({
    id: 'bazi-case-2',
    type: 'bazi',
    title: 'Alice 1996 Updated',
    summary: 'Second BaZi summary',
    fullContent: 'Second BaZi full content',
    baziInput: localBazi.baziInput,
  });
  const allLocal = historyMod.getSavedReadings();
  assert.equal(allLocal.length, 3);

  // 3. Merge & deduplicate local + cloud cases by id only
  const cloudVersion = {
    ...updatedLocalBazi,
    title: 'Alice 1996 Cloud',
    timestamp: '2026-12-01T12:00:00.000Z',
  };
  const merged = cloudMod.mergeSavedReadings(allLocal, [cloudVersion]);
  assert.equal(merged.length, 3);
  assert.equal(
    merged.find((item) => item.id === 'bazi-case-1')?.title,
    'Alice 1996 Cloud'
  );
  assert.equal(
    merged.find((item) => item.id === secondSameTitleLocal.id)?.title,
    'Alice 1996 Updated'
  );
  assert.ok(merged.find((item) => item.id === legacyTarot.id));

  // 4. Mock fetch for account-bazi-cases.ts
  const originalFetch = globalThis.fetch;
  try {
    let postedBodies = [];
    globalThis.fetch = async (url, init) => {
      if (url.includes('id=missing')) {
        return new Response(JSON.stringify({ error: 'case_not_found' }), { status: 404 });
      }
      if (url.includes('id=bazi-case-1') && (!init || init.method === undefined)) {
        return new Response(JSON.stringify({ case: cloudVersion }), { status: 200 });
      }
      if (init?.method === 'POST') {
        const body = JSON.parse(init.body);
        postedBodies.push(body);
        return new Response(
          JSON.stringify({
            case: {
              ...body,
              timestamp: '2026-12-01T12:05:00.000Z',
            },
          }),
          { status: 200 }
        );
      }
      if (init?.method === 'DELETE') {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      return new Response(JSON.stringify({ cases: [cloudVersion] }), { status: 200 });
    };

    const fetched = await cloudMod.getAccountBaziCase('bazi-case-1');
    assert.equal(fetched?.id, 'bazi-case-1');
    assert.equal(fetched?.title, 'Alice 1996 Cloud');

    const missing = await cloudMod.getAccountBaziCase('missing');
    assert.equal(missing, null);

    const saved = await cloudMod.saveAccountBaziCase({
      id: 'bazi-case-1',
      type: 'bazi',
      title: 'Alice Retry',
      summary: 's',
      fullContent: 'content',
      pastExperiences: '2020年转行进入科技行业',
    });
    assert.equal(saved.id, 'bazi-case-1');
    assert.equal(saved.pastExperiences, '2020年转行进入科技行业');
    assert.equal(postedBodies[0].id, 'bazi-case-1');
    assert.equal(postedBodies[0].pastExperiences, '2020年转行进入科技行业');

    const listed = await cloudMod.listAccountBaziCases();
    assert.equal(listed.length, 1);

    await cloudMod.deleteAccountBaziCase('bazi-case-1');
  } finally {
    globalThis.fetch = originalFetch;
  }

  // 5. Static privacy & security invariants
  const routeSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/app/api/account/bazi-cases/route.ts'),
    'utf8'
  );
  assert.ok(routeSrc.includes("onConflict: 'user_id,id'"));
  assert.ok(routeSrc.includes('private, no-store'));
  assert.ok(!routeSrc.includes('error.message'));
  assert.ok(routeSrc.includes('BAZI_PAST_EXPERIENCES_MAX'));
  assert.ok(routeSrc.includes('past_experiences'));
  assert.ok(routeSrc.includes('invalid_past_experiences'));

  const migrationSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/migrations/20261201000002_bazi_cases_compound_pk.sql'),
    'utf8'
  );
  assert.ok(migrationSrc.includes('primary key (user_id, id)'));
  assert.ok(migrationSrc.includes('revoke all on table public.bazi_cases'));
  assert.ok(migrationSrc.includes('grant select, insert, update, delete on table public.bazi_cases'));

  const pastExperiencesMigrationSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/migrations/20261202000001_bazi_case_past_experiences.sql'),
    'utf8'
  );
  assert.ok(pastExperiencesMigrationSrc.includes('add column if not exists past_experiences text'));

  console.log('All BaZi case storage tests passed.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
