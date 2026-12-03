import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const __filename = fileURLToPath(import.meta.url);
const rootDir = path.resolve(path.dirname(__filename), '..');
const srcDir = path.join(rootDir, 'src');
const testEntry = path.join(rootDir, 'tests', 'bazi-scoped-question.test.ts');

const compilerOptions = {
  target: ts.ScriptTarget.ES2020,
  module: ts.ModuleKind.CommonJS,
  moduleResolution: ts.ModuleResolutionKind.NodeJs,
  esModuleInterop: true,
  allowJs: true,
  resolveJsonModule: true,
  jsx: ts.JsxEmit.ReactJSX,
  isolatedModules: true,
};

const transpileTs = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const { outputText } = ts.transpileModule(source, {
    fileName: filename,
    compilerOptions,
  });
  module._compile(outputText, filename);
};

require.extensions['.ts'] = transpileTs;
require.extensions['.tsx'] = transpileTs;

const originalResolveFilename = Module._resolveFilename;
Module._resolveFilename = function resolveWithAlias(request, parent, isMain, options) {
  const mapped = request.startsWith('@/')
    ? path.join(srcDir, request.slice(2))
    : request;
  return originalResolveFilename.call(this, mapped, parent, isMain, options);
};

const originalLoad = Module._load;
Module._load = function loadWithServerStubs(request, parent, isMain) {
  if (request === 'server-only') {
    return {};
  }
  if (request === 'next/server') {
    try {
      return originalLoad.call(this, request, parent, isMain);
    } catch {
      return { after: () => {} };
    }
  }
  return originalLoad.call(this, request, parent, isMain);
};

require(testEntry);
