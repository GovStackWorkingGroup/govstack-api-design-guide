#!/usr/bin/env node
// GovStack API lint driver.
//
// Orchestrates three layers of conformance checking for a Building Block repo:
//   1. File-tree checks the Spectral ruleset cannot see (the chapter 20 repository
//      conventions one-canonical-openapi-entrypoint, no-divergent-openapi-copies,
//      api-surface-inventory and functional-requirement-traceability, and profile
//      rules 3.2/3.3): canonical entrypoint location, legacy swagger.* files,
//      divergent spec copies, requirement coverage.
//   2. Base validators (rule 2.1, profile rule 3.4): openapi-spec-validator and the
//      AsyncAPI CLI.
//   3. The GovStack Spectral ruleset (convention passes-the-govstack-spectral-ruleset),
//      run programmatically.
//
// It also consumes each spec's info.x-govstack-api-guide declaration (convention
// declared-guide-conformance-version) to compare the targeted guide version and to
// suppress findings covered by declared, unexpired exceptions.
//
// Every finding names its owner: a core rule, a profile rule, a repository convention,
// or advice (a good-practice or CFR-proposal check). Spectral check names keep their
// 0.3.0 numbers, so the owner of a check comes from coverage.yaml, not from its name.
//
// The ruleset itself (ruleset.yaml / strict.yaml / rulesets/* / functions/*) is authored
// elsewhere; this driver only loads and runs it.

import { parseArgs } from 'node:util';
import * as fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { checkFramework, FRAMEWORK_API } from './framework.mjs';
import YAML from 'yaml';
import spectralCore from '@stoplight/spectral-core';
import Parsers from '@stoplight/spectral-parsers';
import refResolver from '@stoplight/spectral-ref-resolver';
import bundler from '@stoplight/spectral-ruleset-bundler/with-loader';

const { Spectral, Document } = spectralCore;
const { createHttpAndFileResolver } = refResolver;
const { bundleAndLoadRuleset } = bundler;

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SUPPORTED_GUIDE_VERSION = '0.4.0-draft';
// Where the guide maps every retired 0.3.0 rule number to its new place.
const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

// Spectral severity numbers -> our names. 0=error 1=warn 2=info 3=hint.
const SEVERITY_NAME = ['error', 'warn', 'info', 'hint'];
const SEVERITY_NUM = { error: 0, warn: 1, info: 2, hint: 3 };
// --fail-on threshold: a finding fails the run when its severity number <= threshold.
const FAIL_ON_THRESHOLD = { error: 0, warn: 1, info: 2, never: -1 };
const MODES = new Set(['conformance', 'advisory']);
// --profile -> bundled ruleset file. `legacy` reports wire-contract rules at info.
const PROFILE_RULESETS = { standard: 'ruleset.yaml', strict: 'strict.yaml', legacy: 'legacy.yaml' };
// Values a surface may declare in info.x-govstack-api-guide.profile (convention
// declared-guide-conformance-version).
const DECLARED_PROFILES = new Set(['standard', 'legacy']);

const USAGE = `Usage: node cli.mjs [options]

Lints a Building Block repository against the GovStack Cross-BB API Design Guide.

Options:
  --repo-root <dir>          repository root (default: nearest ancestor with .git)
  --layout <guide|framework> guide (default) or framework (resources/api.yml and
                             functionality front matter, no file overrides)
  --openapi <path>           lint only this OpenAPI file (relative to the repo root)
  --asyncapi <path>          lint only this AsyncAPI file (relative to the repo root)
  --profile <standard|strict|legacy>
                             bundled ruleset: standard (ruleset.yaml, default),
                             strict (strict.yaml, adds noisy heuristics), or
                             legacy (legacy.yaml, wire-contract rules at info for
                             surfaces declaring profile: legacy)
  --strict                   alias of --profile strict
  --ruleset <file>           custom Spectral ruleset (overrides the profile's file)
  --mode <conformance|advisory>
                             conformance (default) requires base validators
  --fail-on <error|warn|info|never>
                             lowest severity that fails the run (default: error)
  --format <text|json>       report format (default: text)
  --skip-validators          skip base validators (advisory mode only)
  --help                     print this help

Exit codes: 0 clean or below threshold, 1 findings at or above --fail-on,
2 operational error.
`;

// Directories never scanned for divergent spec copies (convention
// no-divergent-openapi-copies, profile rule 3.3).
const DIVERGENT_EXCLUDE_DIRS = new Set([
  '.git',
  'node_modules',
  'api-design-guide',
  'test',
]);

// Operational failures (bad flags, unreadable/unparseable spec, ruleset load failure) -> exit 2.
class OperationalError extends Error {}

// --------------------------------------------------------------------------------------
// Argument parsing
// --------------------------------------------------------------------------------------

function parseCliArgs(argv) {
  let values;
  try {
    ({ values } = parseArgs({
      args: argv,
      options: {
        'repo-root': { type: 'string' },
        layout: { type: 'string', default: 'guide' },
        openapi: { type: 'string' },
        asyncapi: { type: 'string' },
        ruleset: { type: 'string' },
        strict: { type: 'boolean', default: false },
        profile: { type: 'string' },
        help: { type: 'boolean', default: false },
        'fail-on': { type: 'string', default: 'error' },
        format: { type: 'string', default: 'text' },
        mode: { type: 'string', default: 'conformance' },
        'skip-validators': { type: 'boolean', default: false },
      },
      allowPositionals: false,
      strict: true,
    }));
  } catch (err) {
    throw new OperationalError(`Invalid arguments: ${err.message}`);
  }
  if (values.help) return values;

  if (!['guide', 'framework'].includes(values.layout)) {
    throw new OperationalError('Invalid --layout (expected guide|framework).');
  }
  if (values.layout === 'framework' && (values.openapi !== undefined || values.asyncapi !== undefined)) {
    throw new OperationalError('--layout framework cannot be combined with --openapi or --asyncapi.');
  }

  if (values.profile !== undefined && !Object.prototype.hasOwnProperty.call(PROFILE_RULESETS, values.profile)) {
    throw new OperationalError(
      `Invalid --profile value "${values.profile}" (expected standard|strict|legacy).`,
    );
  }
  if (values.strict && values.profile !== undefined && values.profile !== 'strict') {
    throw new OperationalError(
      `--strict is an alias of --profile strict and cannot be combined with --profile ${values.profile}.`,
    );
  }
  values.profile = values.profile ?? (values.strict ? 'strict' : 'standard');

  const failOn = values['fail-on'];
  if (!Object.prototype.hasOwnProperty.call(FAIL_ON_THRESHOLD, failOn)) {
    throw new OperationalError(
      `Invalid --fail-on value "${failOn}" (expected error|warn|info|never).`,
    );
  }
  const format = values.format;
  if (format !== 'text' && format !== 'json') {
    throw new OperationalError(`Invalid --format value "${format}" (expected text|json).`);
  }
  if (!MODES.has(values.mode)) {
    throw new OperationalError(
      `Invalid --mode value "${values.mode}" (expected conformance|advisory).`,
    );
  }
  if (values.mode === 'conformance' && values['skip-validators']) {
    throw new OperationalError(
      '--skip-validators is only available with --mode advisory; conformance requires base validators.',
    );
  }
  return values;
}

// --------------------------------------------------------------------------------------
// Path resolution
// --------------------------------------------------------------------------------------

// Nearest ancestor of `start` (inclusive) containing a .git entry, else `start`.
function findRepoRoot(start) {
  let dir = path.resolve(start);
  for (;;) {
    if (fs.existsSync(path.join(dir, '.git'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return path.resolve(start);
    dir = parent;
  }
}

function resolveConfig(values) {
  const repoRoot = values['repo-root']
    ? path.resolve(values['repo-root'])
    : findRepoRoot(process.cwd());

  const openapiPath = values.openapi ? path.resolve(repoRoot, values.openapi) : null;
  const asyncapiPath = values.asyncapi ? path.resolve(repoRoot, values.asyncapi) : null;

  let rulesetPath;
  if (values.ruleset) {
    rulesetPath = path.resolve(values.ruleset);
  } else {
    rulesetPath = path.join(HERE, PROFILE_RULESETS[values.profile]);
  }

  return {
    repoRoot,
    layout: values.layout,
    openapiPath,
    asyncapiPath,
    rulesetPath,
    profile: values.profile,
    failOn: values['fail-on'],
    format: values.format,
    mode: values.mode,
    skipValidators: values['skip-validators'],
  };
}

// --------------------------------------------------------------------------------------
// Spec file loading
// --------------------------------------------------------------------------------------

// Returns { present, empty, content, data }. `present` means the file exists and holds
// more than whitespace. An unreadable-but-existing file, or unparseable YAML, is fatal.
async function loadSpec(absPath, relDisplay) {
  let content;
  try {
    content = await fsp.readFile(absPath, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return { present: false, empty: false };
    throw new OperationalError(`Cannot read spec file ${relDisplay}: ${err.message}`);
  }
  if (content.trim() === '') return { present: false, empty: true };

  let data;
  try {
    data = YAML.parse(content);
  } catch (err) {
    throw new OperationalError(`Cannot parse spec file ${relDisplay}: ${err.message}`);
  }
  return { present: true, empty: false, content, data };
}

// A driver finding names its owner: `rule` (a core or profile rule id) or
// `convention` (a repository convention slug). See ownerOfDriverFinding.
function driverFinding(file, code, message, { rule = null, convention = null, severity = 'error' } = {}) {
  return {
    file,
    code,
    ...ownerOfDriverFinding(code, rule, convention),
    severity,
    message,
    jsonPath: [],
    range: null,
    documentationUrl: null,
  };
}

async function readOptionalText(absPath) {
  try {
    return { exists: true, content: await fsp.readFile(absPath, 'utf8') };
  } catch (err) {
    if (err.code === 'ENOENT') return { exists: false, content: '' };
    throw new OperationalError(`Cannot read ${absPath}: ${err.message}`);
  }
}

function isInside(parent, candidate) {
  const relative = path.relative(path.resolve(parent), path.resolve(candidate));
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
}

function parseYamlObject(content, displayPath) {
  try {
    const value = YAML.parse(content);
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('document root must be an object');
    }
    return value;
  } catch (err) {
    throw new OperationalError(`Cannot parse ${displayPath}: ${err.message}`);
  }
}

function validateIndexDocument(index, indexRel, repoRoot, findings) {
  const declarations = [];
  const standardSurfaces = [];
  let noApi = false;

  if (index.version !== 1) {
    findings.push(driverFinding(indexRel, 'api-index-invalid', 'api/index.yaml must declare version: 1.'));
  }

  const hasApis = Object.prototype.hasOwnProperty.call(index, 'apis');
  const hasNoApi = Object.prototype.hasOwnProperty.call(index, 'noApi');
  if (hasApis === hasNoApi) {
    findings.push(
      driverFinding(
        indexRel,
        'api-index-invalid',
        'api/index.yaml must declare exactly one of a non-empty apis list or noApi: true.',
      ),
    );
    return { declarations, standardSurfaces, noApi };
  }

  if (hasNoApi) {
    if (index.noApi !== true) {
      findings.push(driverFinding(indexRel, 'api-index-invalid', 'noApi must be true when declared.'));
      return { declarations, standardSurfaces, noApi };
    }
    noApi = true;
    if (typeof index.reason !== 'string' || index.reason.trim().length < 3) {
      findings.push(
        driverFinding(indexRel, 'api-index-invalid', 'noApi: true requires a non-empty reason.'),
      );
    }
    return { declarations, standardSurfaces, noApi };
  }

  if (!Array.isArray(index.apis) || index.apis.length === 0) {
    findings.push(driverFinding(indexRel, 'api-index-invalid', 'apis must be a non-empty array.'));
    return { declarations, standardSurfaces, noApi };
  }

  const seen = new Set();
  for (const [i, entry] of index.apis.entries()) {
    const itemPath = `${indexRel}#apis[${i}]`;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      findings.push(driverFinding(indexRel, 'api-index-invalid', `${itemPath} must be an object.`));
      continue;
    }
    if (entry.type !== 'openapi' && entry.type !== 'asyncapi' && entry.type !== 'standard') {
      findings.push(
        driverFinding(indexRel, 'api-index-invalid', `${itemPath}.type must be openapi, asyncapi, or standard.`),
      );
      continue;
    }
    if (entry.type === 'standard') {
      if (typeof entry.name !== 'string' || !entry.name.trim()) {
        findings.push(driverFinding(indexRel, 'api-index-invalid', `${itemPath}.name is required.`));
        continue;
      }
      if (!isHttpsUrl(entry.reference)) {
        findings.push(
          driverFinding(indexRel, 'api-index-invalid', `${itemPath}.reference must be an absolute HTTPS URL.`),
        );
        continue;
      }
      if (entry.discovery !== undefined && (typeof entry.discovery !== 'string' || !entry.discovery.trim())) {
        findings.push(
          driverFinding(indexRel, 'api-index-invalid', `${itemPath}.discovery must be a non-empty string when present.`),
        );
        continue;
      }
      const key = `standard:${entry.name.trim()}:${entry.reference}`;
      if (seen.has(key)) {
        findings.push(driverFinding(indexRel, 'api-index-invalid', `${itemPath} duplicates a standard surface.`));
        continue;
      }
      seen.add(key);
      standardSurfaces.push({
        kind: 'standard',
        name: entry.name.trim(),
        reference: entry.reference,
        discovery: entry.discovery?.trim() ?? null,
        declaredBy: indexRel,
      });
      continue;
    }
    if (typeof entry.path !== 'string' || !entry.path.trim()) {
      findings.push(driverFinding(indexRel, 'api-index-invalid', `${itemPath}.path is required.`));
      continue;
    }
    const normalized = entry.path.replaceAll('\\', '/').replace(/^\.\//, '');
    const abs = path.resolve(repoRoot, normalized);
    if (!isInside(path.join(repoRoot, 'api'), abs) || !/\.ya?ml$/i.test(normalized)) {
      findings.push(
        driverFinding(
          indexRel,
          'api-index-invalid',
          `${itemPath}.path must be a repo-relative YAML path inside api/.`,
        ),
      );
      continue;
    }
    if (seen.has(abs)) {
      findings.push(driverFinding(indexRel, 'api-index-invalid', `${itemPath}.path is duplicated.`));
      continue;
    }
    seen.add(abs);
    declarations.push({ kind: entry.type, abs, declaredBy: indexRel });
  }
  return { declarations, standardSurfaces, noApi };
}

async function discoverApiDeclarations(cfg, rel, findings, notices) {
  if (cfg.layout === 'framework') {
    const inventory = await readOptionalText(path.join(cfg.repoRoot, 'api', 'index.yaml'));
    if (inventory.exists) {
      findings.push(driverFinding('api/index.yaml', 'framework-conflicting-inventory',
        'Use the default guide layout to validate an API inventory. The framework layout covers one local Service API only.'));
    }
    return {
      declarations: [{ kind: 'openapi', abs: path.join(cfg.repoRoot, FRAMEWORK_API), declaredBy: 'framework' }],
      standardSurfaces: [], noApi: false, indexPresent: false,
    };
  }
  const explicit = [];
  if (cfg.openapiPath) explicit.push({ kind: 'openapi', abs: cfg.openapiPath, declaredBy: 'CLI' });
  if (cfg.asyncapiPath) explicit.push({ kind: 'asyncapi', abs: cfg.asyncapiPath, declaredBy: 'CLI' });
  if (explicit.length) {
    return { declarations: explicit, standardSurfaces: [], noApi: false, indexPresent: false };
  }

  const indexAbs = path.join(cfg.repoRoot, 'api', 'index.yaml');
  const indexRel = rel(indexAbs);
  const indexFile = await readOptionalText(indexAbs);
  if (indexFile.exists) {
    if (!indexFile.content.trim()) {
      findings.push(driverFinding(indexRel, 'api-index-invalid', 'api/index.yaml must not be empty.'));
      return { declarations: [], standardSurfaces: [], noApi: false, indexPresent: true };
    }
    const index = parseYamlObject(indexFile.content, indexRel);
    return { ...validateIndexDocument(index, indexRel, cfg.repoRoot, findings), indexPresent: true };
  }

  const declarations = [];
  for (const [kind, name] of [
    ['openapi', 'openapi.yaml'],
    ['asyncapi', 'asyncapi.yaml'],
  ]) {
    const abs = path.join(cfg.repoRoot, 'api', name);
    const candidate = await readOptionalText(abs);
    if (candidate.exists) declarations.push({ kind, abs, declaredBy: 'canonical-path' });
  }

  if (declarations.length === 0) {
    const message =
      'No API declaration found. Add api/openapi.yaml or api/asyncapi.yaml, declare a standard-defined surface in api/index.yaml, or declare noApi: true with a reason.';
    if (cfg.mode === 'conformance') {
      findings.push(driverFinding('api/index.yaml', 'api-declaration-required', message));
    } else {
      notices.push(message);
    }
  }
  return { declarations, standardSurfaces: [], noApi: false, indexPresent: false };
}

async function loadDeclaredSpecs(declarations, rel, findings) {
  const specs = [];
  for (const declaration of declarations) {
    const relSpec = rel(declaration.abs);
    const loaded = await loadSpec(declaration.abs, relSpec);
    if (!loaded.present) {
      findings.push(
        driverFinding(
          relSpec,
          loaded.empty ? 'declared-spec-empty' : 'declared-spec-missing',
          `Declared ${declaration.kind} specification ${relSpec} ${loaded.empty ? 'is empty' : 'does not exist'}.`,
          declaration.kind === 'openapi' ? { convention: 'one-canonical-openapi-entrypoint' } : { rule: '3.2' },
        ),
      );
      continue;
    }
    const actualKind =
      typeof loaded.data?.openapi === 'string'
        ? 'openapi'
        : typeof loaded.data?.asyncapi === 'string'
          ? 'asyncapi'
          : null;
    if (actualKind !== declaration.kind) {
      findings.push(
        driverFinding(
          relSpec,
          'declared-spec-type',
          `Declared ${declaration.kind} specification ${relSpec} does not contain a matching root version field.`,
          { rule: declaration.kind === 'openapi' ? '2.1' : '3.1' },
        ),
      );
      continue;
    }
    specs.push({ kind: declaration.kind, abs: declaration.abs, ...loaded });
  }
  return specs;
}

// --------------------------------------------------------------------------------------
// File-tree checks (conventions one-canonical-openapi-entrypoint and
// no-divergent-openapi-copies, profile rules 3.2 and 3.3)
// --------------------------------------------------------------------------------------

// Legacy api/swagger.{yaml,json} artifacts are always non-conformant, including
// empty placeholders. An explicit no-API declaration lives in api/index.yaml.
async function checkLegacySwagger(repoRoot, rel, findings) {
  let anyPresent = false;
  for (const name of ['swagger.yaml', 'swagger.json']) {
    const abs = path.join(repoRoot, 'api', name);
    let content;
    try {
      content = await fsp.readFile(abs, 'utf8');
    } catch (err) {
      if (err.code === 'ENOENT') continue;
      throw new OperationalError(`Cannot read ${rel(abs)}: ${err.message}`);
    }
    anyPresent = true;
    const qualifier = content.trim() === '' ? 'Empty legacy placeholder' : 'Legacy API specification';
    findings.push(
      driverFinding(
        rel(abs),
        'file-canonical-name',
        `${qualifier} ${rel(abs)} must be removed or migrated to a declared YAML entrypoint under api/ ` +
          '(guide repository convention one-canonical-openapi-entrypoint).',
      ),
    );
  }
  return anyPresent;
}

async function readHead(absPath, n) {
  const fh = await fsp.open(absPath, 'r');
  try {
    const buf = Buffer.alloc(n);
    const { bytesRead } = await fh.read(buf, 0, n, 0);
    return buf.subarray(0, bytesRead).toString('utf8');
  } finally {
    await fh.close();
  }
}

const SNIFF_RE = /(?:^|[\s"'{,])(openapi|asyncapi)["']?\s*:/im;
const SNIFF_BYTES = 2048;
const FULL_PARSE_MAX_BYTES = 5 * 1024 * 1024;

function topLevelKindFromHead(head) {
  const yaml = head.match(/^(openapi|asyncapi)\s*:/im);
  const json = head.match(/^\s*\{\s*"(openapi|asyncapi)"\s*:/i);
  const key = yaml?.[1] ?? json?.[1];
  if (!key) return null;
  return key.toLowerCase() === 'openapi' ? 'OpenAPI' : 'AsyncAPI';
}

// Cheap top-of-file sniff, then confirm by parse (only if not huge). Returns
// { kind } when the file looks like a top-level OpenAPI/AsyncAPI document, else null.
async function sniffSpec(absPath) {
  let head;
  try {
    head = await readHead(absPath, SNIFF_BYTES);
  } catch {
    return null;
  }
  if (!SNIFF_RE.test(head)) return null;

  let size = 0;
  try {
    size = (await fsp.stat(absPath)).size;
  } catch {
    return null;
  }
  if (size > FULL_PARSE_MAX_BYTES) {
    // Too large to parse cheaply; trust the sniff (heuristic).
    return { kind: 'API', heuristic: true };
  }
  let data;
  try {
    data = YAML.parse(await fsp.readFile(absPath, 'utf8'));
  } catch (err) {
    const kind = topLevelKindFromHead(head);
    return kind ? { kind, heuristic: false, unparseable: true, error: err.message } : null;
  }
  const shape = documentShape(data);
  return shape ? { ...shape, heuristic: false } : null;
}

// Classifies parsed data as a top-level OpenAPI/AsyncAPI document. `supportOnly` marks an
// operation-free component library.
function documentShape(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const hasEntries = (value) =>
    value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length > 0;
  const hasComponents = hasEntries(data.components);
  if (typeof data.openapi === 'string') {
    return {
      kind: 'OpenAPI',
      supportOnly: hasComponents && !hasEntries(data.paths) && !hasEntries(data.webhooks),
    };
  }
  if (typeof data.asyncapi === 'string') {
    return {
      kind: 'AsyncAPI',
      supportOnly: hasComponents && !hasEntries(data.channels) && !hasEntries(data.operations),
    };
  }
  return null;
}

// Complete example contracts under api/examples/ are validated like canonical files
// (guide chapter 20) but are not API surfaces: they are excluded from divergent-copy
// discovery and from requirement coverage. Operation-free component libraries are skipped.
async function discoverExampleSpecs(repoRoot, skipAbs, rel) {
  const specs = [];

  async function walk(dir) {
    let entries;
    try {
      entries = await fsp.readdir(dir, { withFileTypes: true });
    } catch (err) {
      if (err.code === 'ENOENT') return;
      throw new OperationalError(`Cannot read ${rel(dir)}: ${err.message}`);
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else if (entry.isFile()) {
        if (!/\.(ya?ml|json)$/i.test(entry.name)) continue;
        if (skipAbs.has(path.resolve(full))) continue;
        if (!SNIFF_RE.test(await readHead(full, SNIFF_BYTES))) continue;
        const loaded = await loadSpec(full, rel(full));
        const shape = loaded.present ? documentShape(loaded.data) : null;
        if (!shape || shape.supportOnly) continue;
        specs.push({ kind: shape.kind === 'OpenAPI' ? 'openapi' : 'asyncapi', abs: full, ...loaded });
      }
    }
  }

  await walk(path.join(repoRoot, 'api', 'examples'));
  return specs;
}

// Walk the repo for undeclared top-level specs, including api/ and spec/ assets.
// Parsed documents are deterministic errors; only oversized sniff-only hits stay advisory.
async function scanDivergentCopies(repoRoot, skipAbs, rel, findings) {
  const commonRoot = path.resolve(repoRoot, 'api', 'common');
  const legacyRoot = path.resolve(repoRoot, 'api', 'legacy');

  async function walk(dir) {
    let entries;
    try {
      entries = await fsp.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (DIVERGENT_EXCLUDE_DIRS.has(entry.name)) continue;
        // Archived contracts are historical material, not undeclared current
        // surfaces. Explicit declarations are loaded and validated separately.
        if (path.resolve(full) === legacyRoot) continue;
        // Only this exact examples tree has a separate validation pass.
        if (full === path.join(repoRoot, "api", "examples")) continue;
        await walk(full);
      } else if (entry.isFile()) {
        if (!/\.(ya?ml|json)$/i.test(entry.name)) continue;
        if (skipAbs.has(path.resolve(full))) continue;
        const hit = await sniffSpec(full);
        if (hit) {
          const insideCommonRoot = path.resolve(full).startsWith(`${commonRoot}${path.sep}`);
          if (insideCommonRoot && hit.supportOnly) continue;
          const owners =
            hit.kind === 'AsyncAPI'
              ? 'profile rule §3.2 and repository convention api-surface-inventory'
              : 'repository conventions one-canonical-openapi-entrypoint and api-surface-inventory';
          if (hit.unparseable) {
            findings.push(
              driverFinding(
                rel(full),
                'file-unparseable-spec',
                `${rel(full)} looks like an undeclared ${hit.kind} document but cannot be parsed: ${hit.error} ` +
                  `(guide ${owners}).`,
              ),
            );
            continue;
          }
          findings.push(
            driverFinding(
              rel(full),
              'file-undeclared-spec',
              `${hit.heuristic ? 'Heuristic: ' : ''}${rel(full)} is an undeclared ${hit.kind} document. ` +
                `Every top-level API specification must be canonical or listed in api/index.yaml ` +
                `(guide ${owners}).`,
              { severity: hit.heuristic ? 'warn' : 'error' },
            ),
          );
        }
      }
    }
  }

  await walk(repoRoot);
}

// --------------------------------------------------------------------------------------
// Requirement-to-contract coverage (api/coverage.yaml)
// --------------------------------------------------------------------------------------

const REQUIREMENT_ID_RE = /^govstack-[a-z0-9]+(?:[-.][a-z0-9]+)*#req-[1-9][0-9]*$/;
const DISPOSITIONS = new Set(['operation', 'message', 'external', 'non-api', 'planned']);
const REQUIREMENT_HEADING_RE =
  /^\s*###\s+#([1-9][0-9]*)\s+(.+?)\s+\((REQUIRED|RECOMMENDED|DRAFT|DEPRECATED)\s+(IMMUTABLE|EXTENSIBLE|REPLACEABLE|INAPPLICABLE)\s+(OBSERVABLE|AUDITABLE)\)\s*$/;
const REQUIREMENT_REFERENCE_RE =
  /^\s*`(govstack-[a-z0-9]+(?:[-.][a-z0-9]+)*#req-([1-9][0-9]*))(?:\s+(extends|replaces)\s+(govstack-[a-z0-9]+(?:[-.][a-z0-9]+)*#req-[1-9][0-9]*))?`\s*$/;
const LEGACY_REQUIREMENT_RE =
  /^\s*-\s+\*\*[^*]+\*\*\s+\*\*(REQUIRED|RECOMMENDED|OPTIONAL|DRAFT|DEPRECATED)\*\*:/;
const LOOKS_LIKE_REQUIREMENT_HEADING_RE = /^\s*#+\s+#\d+\s+/;

function nonEmptyStrings(value) {
  return Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string' && item.trim());
}

function isHttpUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isHttpsUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

async function scanRequirementMarkers(repoRoot, rel, findings) {
  const specDir = path.join(repoRoot, 'spec');
  const markers = new Map();
  const draftMarkers = new Map();
  const seenIds = new Map();

  async function walk(dir) {
    let entries;
    try {
      entries = await fsp.readdir(dir, { withFileTypes: true });
    } catch (err) {
      if (err.code === 'ENOENT') return;
      throw new OperationalError(`Cannot scan requirement sources under ${rel(dir)}: ${err.message}`);
    }
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
        continue;
      }
      if (!entry.isFile() || !/\.md$/i.test(entry.name)) continue;
      const lines = (await fsp.readFile(full, 'utf8')).split(/\r?\n/);
      let fenced = false;
      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i];
        if (/^\s*```/.test(line)) {
          fenced = !fenced;
          continue;
        }
        if (fenced) continue;
        const match = line.match(REQUIREMENT_HEADING_RE);
        if (match) {
          const [, headingNumber, title, level, mutability, verification] = match;
          const headingLocation = `${rel(full)}:${i + 1}`;
          let referenceLine = i + 1;
          while (referenceLine < lines.length && !lines[referenceLine].trim()) referenceLine += 1;
          const reference = lines[referenceLine]?.match(REQUIREMENT_REFERENCE_RE);
          if (!reference) {
            findings.push(
              driverFinding(
                rel(full),
                'requirements-invalid-marker',
                `Requirement at ${headingLocation} must be followed by a canonical ` +
                  '`govstack-...#req-N` identifier, optionally with extends or replaces.',
              ),
            );
            continue;
          }
          const [, id, referenceNumber, relation, parent] = reference;
          const referenceLocation = `${rel(full)}:${referenceLine + 1}`;
          let bodyLine = referenceLine + 1;
          while (bodyLine < lines.length && !lines[bodyLine].trim()) bodyLine += 1;
          while (/^`?KF:\s+\S/.test(lines[bodyLine]?.trim() ?? '')) {
            bodyLine += 1;
            while (bodyLine < lines.length && !lines[bodyLine].trim()) bodyLine += 1;
          }
          const body = lines[bodyLine]?.trim() ?? '';
          if (!body || /^#{1,6}\s+/.test(body)) {
            findings.push(
              driverFinding(
                rel(full),
                'requirements-invalid-marker',
                `Requirement ${id} at ${headingLocation} must include body text after its canonical identifier and optional KF lines.`,
              ),
            );
            i = referenceLine;
            continue;
          }
          if (headingNumber !== referenceNumber) {
            findings.push(
              driverFinding(
                rel(full),
                'requirements-invalid-marker',
                `Requirement number #${headingNumber} at ${headingLocation} does not match ${id} at ${referenceLocation}.`,
              ),
            );
          }
          if (mutability === 'INAPPLICABLE' && !relation) {
            findings.push(
              driverFinding(
                rel(full),
                'requirements-invalid-marker',
                `INAPPLICABLE requirement ${id} must identify a parent requirement with extends or replaces.`,
              ),
            );
          }
          if (seenIds.has(id)) {
            findings.push(
              driverFinding(
                rel(full),
                'requirements-duplicate-id',
                `Requirement id "${id}" is duplicated at ${seenIds.get(id)} and ${referenceLocation}.`,
              ),
            );
          } else {
            seenIds.set(id, referenceLocation);
            const active = (level === 'REQUIRED' || level === 'RECOMMENDED') && mutability !== 'INAPPLICABLE';
            if (active || (level === 'DRAFT' && mutability !== 'INAPPLICABLE')) {
              (active ? markers : draftMarkers).set(id, {
                id,
                title: title.trim(),
                level,
                mutability,
                verification,
                relation: relation ?? null,
                parent: parent ?? null,
                location: headingLocation,
              });
            }
          }
          i = referenceLine;
          continue;
        }
        if (LEGACY_REQUIREMENT_RE.test(line)) {
          findings.push(
            driverFinding(
              rel(full),
              'requirements-unkeyed',
              `Legacy requirement marker at ${rel(full)}:${i + 1}; use the GovStack requirement heading, classifiers, and canonical identifier.`,
            ),
          );
        } else if (LOOKS_LIKE_REQUIREMENT_HEADING_RE.test(line)) {
          findings.push(
            driverFinding(
              rel(full),
              'requirements-invalid-marker',
              `Invalid GovStack requirement heading at ${rel(full)}:${i + 1}; expected all three CFR classifiers.`,
            ),
          );
        }
      }
    }
  }

  await walk(specDir);
  return { markers, draftMarkers };
}

function collectReferenceInventory(specs, rel, findings, coverageRel) {
  const operationOwners = new Map();
  const messageOwners = new Map();

  const addOwner = (map, id, owner) => {
    if (typeof id !== 'string' || !id.trim()) return;
    const owners = map.get(id) ?? new Set();
    owners.add(owner);
    map.set(id, owners);
  };

  for (const spec of specs) {
    const owner = rel(spec.abs);
    if (spec.kind === 'openapi') {
      const paths = spec.data?.paths;
      if (paths && typeof paths === 'object') {
        for (const item of Object.values(paths)) {
          if (!item || typeof item !== 'object') continue;
          for (const method of HTTP_METHODS) addOwner(operationOwners, item[method]?.operationId, owner);
        }
      }
      const webhooks = spec.data?.webhooks;
      if (webhooks && typeof webhooks === 'object') {
        for (const item of Object.values(webhooks)) {
          if (!item || typeof item !== 'object') continue;
          for (const method of HTTP_METHODS) addOwner(operationOwners, item[method]?.operationId, owner);
        }
      }
    } else {
      for (const id of Object.keys(spec.data?.operations ?? {})) addOwner(operationOwners, id, owner);
      const ownMessages = new Set(Object.keys(spec.data?.components?.messages ?? {}));
      for (const channel of Object.values(spec.data?.channels ?? {})) {
        for (const id of Object.keys(channel?.messages ?? {})) ownMessages.add(id);
      }
      for (const id of ownMessages) addOwner(messageOwners, id, owner);
    }
  }

  for (const [id, owners] of operationOwners) {
    if (owners.size > 1) {
      findings.push(
        driverFinding(
          coverageRel,
          'coverage-ambiguous-reference',
          `Operation identifier "${id}" is declared by multiple surfaces: ${[...owners].join(', ')}.`,
        ),
      );
    }
  }
  for (const [id, owners] of messageOwners) {
    if (owners.size > 1) {
      findings.push(
        driverFinding(
          coverageRel,
          'coverage-ambiguous-reference',
          `Message key "${id}" is declared by multiple surfaces: ${[...owners].join(', ')}.`,
        ),
      );
    }
  }

  return { operationOwners, messageOwners };
}

async function validateRequirementCoverage(cfg, specs, hasDeclaredSurface, noApi, rel, findings, notices) {
  const coverageAbs = path.join(cfg.repoRoot, 'api', 'coverage.yaml');
  const coverageRel = rel(coverageAbs);
  const file = await readOptionalText(coverageAbs);

  if (noApi) {
    if (file.exists) {
      findings.push(
        driverFinding(
          coverageRel,
          'coverage-without-api',
          'api/coverage.yaml must be removed when api/index.yaml declares noApi: true.',
        ),
      );
    }
    return;
  }
  if (!hasDeclaredSurface) return;
  const { markers, draftMarkers } = await scanRequirementMarkers(cfg.repoRoot, rel, findings);
  if (markers.size === 0) {
    notices.push(
      'No active REQUIRED or RECOMMENDED requirements are declared. This run validates API artifacts; ' +
        'it does not establish requirement maturity or Building Block certification.',
    );
  }
  if (!file.exists || !file.content.trim()) {
    findings.push(
      driverFinding(
        coverageRel,
        file.exists ? 'coverage-empty' : 'coverage-missing',
        'Declared API surfaces require api/coverage.yaml with version: 1 and a requirements array.',
      ),
    );
    return;
  }

  const doc = parseYamlObject(file.content, coverageRel);
  const { operationOwners, messageOwners } = collectReferenceInventory(specs, rel, findings, coverageRel);
  if (doc.version !== 1) {
    findings.push(driverFinding(coverageRel, 'coverage-invalid', 'api/coverage.yaml must declare version: 1.'));
  }
  const groups = [
    { name: 'requirements', expectedMarkers: markers, entries: doc.requirements, draft: false },
    { name: 'draftRequirements', expectedMarkers: draftMarkers, entries: doc.draftRequirements === undefined ? [] : doc.draftRequirements, draft: true },
  ];
  for (const group of groups) {
    if (!Array.isArray(group.entries)) {
      findings.push(driverFinding(coverageRel, 'coverage-invalid', `${group.name} must be an array.`));
    }
  }
  const entries = groups.flatMap((group) =>
    Array.isArray(group.entries) ? group.entries.map((entry, i) => ({ ...group, entry, i })) : [],
  );
  if (doc.draftRequirements !== undefined) {
    notices.push(
      'draftRequirements records optional design traceability for DRAFT requirements. ' +
        'These mappings do not satisfy active coverage obligations or establish implementation certification.',
    );
  }

  const seenIds = new Set();
  const activeIds = new Set();
  for (const { name, expectedMarkers, draft, entry, i } of entries) {
    const label = `${name}[${i}]`;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      findings.push(driverFinding(coverageRel, 'coverage-invalid', `${label} must be an object.`));
      continue;
    }
    if (typeof entry.id !== 'string' || !REQUIREMENT_ID_RE.test(entry.id)) {
      findings.push(
        driverFinding(
          coverageRel,
          'coverage-invalid',
          `${label}.id must match ${REQUIREMENT_ID_RE}.`,
        ),
      );
    } else if (seenIds.has(entry.id)) {
      findings.push(driverFinding(coverageRel, 'coverage-invalid', `Requirement id "${entry.id}" is duplicated.`));
    } else {
      seenIds.add(entry.id);
      if (!expectedMarkers.has(entry.id)) {
        findings.push(
          driverFinding(
            coverageRel,
            'coverage-unknown-requirement',
            `${label} id "${entry.id}" has no matching ${draft ? 'DRAFT' : 'active REQUIRED or RECOMMENDED'} marker under spec/**/*.md.`,
          ),
        );
      } else if (!draft) {
        activeIds.add(entry.id);
      }
    }

    if (!DISPOSITIONS.has(entry.disposition)) {
      findings.push(
        driverFinding(
          coverageRel,
          'coverage-invalid',
          `${label}.disposition must be one of ${[...DISPOSITIONS].join(', ')}.`,
        ),
      );
      continue;
    }

    const allowedKeys = {
      operation: new Set(['id', 'disposition', 'operations']),
      message: new Set(['id', 'disposition', 'messages']),
      external: new Set(['id', 'disposition', 'reference']),
      'non-api': new Set(['id', 'disposition', 'rationale']),
      planned: new Set(['id', 'disposition', 'issue']),
    }[entry.disposition];
    const extras = Object.keys(entry).filter((key) => !allowedKeys.has(key));
    if (extras.length) {
      findings.push(
        driverFinding(
          coverageRel,
          'coverage-invalid',
          `${label} has fields incompatible with ${entry.disposition}: ${extras.join(', ')}.`,
        ),
      );
    }

    if (entry.disposition === 'operation') {
      if (!nonEmptyStrings(entry.operations)) {
        findings.push(driverFinding(coverageRel, 'coverage-invalid', `${label}.operations must be a non-empty string array.`));
      } else {
        for (const id of new Set(entry.operations)) {
          if (!operationOwners.has(id)) {
            findings.push(
              driverFinding(coverageRel, 'coverage-missing-reference', `${label} references unknown operation "${id}".`),
            );
          }
        }
      }
    } else if (entry.disposition === 'message') {
      if (!nonEmptyStrings(entry.messages)) {
        findings.push(driverFinding(coverageRel, 'coverage-invalid', `${label}.messages must be a non-empty string array.`));
      } else {
        for (const id of new Set(entry.messages)) {
          if (!messageOwners.has(id)) {
            findings.push(
              driverFinding(coverageRel, 'coverage-missing-reference', `${label} references unknown message "${id}".`),
            );
          }
        }
      }
    } else if (entry.disposition === 'external') {
      if (!isHttpUrl(entry.reference)) {
        findings.push(driverFinding(coverageRel, 'coverage-invalid', `${label}.reference must be an http(s) URL.`));
      }
    } else if (entry.disposition === 'non-api') {
      if (typeof entry.rationale !== 'string' || entry.rationale.trim().length < 3) {
        findings.push(driverFinding(coverageRel, 'coverage-invalid', `${label}.rationale is required.`));
      }
    } else {
      if (!isHttpUrl(entry.issue)) {
        findings.push(driverFinding(coverageRel, 'coverage-invalid', `${label}.issue must be an http(s) URL.`));
      } else if (draft) {
        notices.push(`${label} remains planned draft work and is not implemented: ${entry.issue}.`);
      } else {
        findings.push(
          driverFinding(
            coverageRel,
            'coverage-planned',
            `${label} remains planned and is not implemented: ${entry.issue}.`,
            { severity: cfg.mode === 'conformance' ? 'error' : 'warn' },
          ),
        );
      }
    }
  }

  for (const [id, marker] of markers) {
    if (!activeIds.has(id)) {
      findings.push(
        driverFinding(
          coverageRel,
          'coverage-missing-requirement',
          `Requirement "${id}" at ${marker.location} is not represented in api/coverage.yaml.`,
        ),
      );
    }
  }
}

// --------------------------------------------------------------------------------------
// Base validators (rule 2.1 for OpenAPI, profile rule 3.4 for AsyncAPI)
// --------------------------------------------------------------------------------------

function runCommand(cmd, args) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (err) {
      resolve({ code: null, stdout: '', stderr: '', spawnError: err });
      return;
    }
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d.toString()));
    child.stderr.on('data', (d) => (stderr += d.toString()));
    child.on('error', (err) => resolve({ code: null, stdout, stderr, spawnError: err }));
    child.on('close', (code) => resolve({ code, stdout, stderr, spawnError: null }));
  });
}

function trimOutput(s) {
  const t = s.trim();
  const max = 800;
  return t.length > max ? `${t.slice(0, max)} …[truncated]` : t;
}

// Result shape: { ok } | { notice } | { finding: <message> }.
async function validateOpenapi(absPath) {
  const r = await runCommand('openapi-spec-validator', [absPath]);
  if (r.spawnError) {
    return {
      unavailable:
        `openapi-spec-validator not found; skipping OpenAPI base validation (§2.1). ` +
          `Install with: uv tool install openapi-spec-validator==0.9.0`,
    };
  }
  if (r.code === 0) return { ok: true };
  return { finding: `openapi-spec-validator: ${trimOutput(`${r.stdout}\n${r.stderr}`)}` };
}

// npx may report a missing package rather than a validation failure; those messages mean
// "fall back to a globally installed asyncapi CLI", not "the spec is invalid".
const NPX_UNAVAILABLE_RE =
  /could not determine executable|npm error|not been installed|could not resolve|E404|command not found|no such file/i;

async function validateAsyncapi(absPath) {
  const npx = await runCommand('npx', ['--no-install', '@asyncapi/cli', 'validate', absPath]);
  if (!npx.spawnError) {
    if (npx.code === 0) return { ok: true };
    const out = `${npx.stdout}\n${npx.stderr}`;
    if (!NPX_UNAVAILABLE_RE.test(out)) {
      return { finding: `@asyncapi/cli: ${trimOutput(out)}` };
    }
    // else: package unavailable via npx -> fall through to a global asyncapi binary.
  }

  const global = await runCommand('asyncapi', ['validate', absPath]);
  if (global.spawnError) {
    return {
      unavailable:
        `AsyncAPI CLI not found; skipping AsyncAPI base validation (profile §3.4). ` +
          `Install with: npm install --global @asyncapi/cli@6.0.2`,
    };
  }
  if (global.code === 0) return { ok: true };
  return { finding: `asyncapi validate: ${trimOutput(`${global.stdout}\n${global.stderr}`)}` };
}

async function runBaseValidator(kind, absPath, rel, findings, notices, mode) {
  const result =
    kind === 'openapi' ? await validateOpenapi(absPath) : await validateAsyncapi(absPath);
  const rule = kind === 'openapi' ? '2.1' : '3.4';
  if (result.unavailable) {
    if (mode === 'conformance') {
      findings.push(driverFinding(rel(absPath), 'base-validator-unavailable', result.unavailable, { rule }));
    } else {
      notices.push(result.unavailable);
    }
  } else if (result.finding) {
    findings.push(
      driverFinding(rel(absPath), 'base-validator', result.finding, { rule }),
    );
  }
}

// --------------------------------------------------------------------------------------
// Spectral
// --------------------------------------------------------------------------------------

async function loadRuleset(rulesetPath) {
  try {
    await fsp.access(rulesetPath);
  } catch {
    throw new OperationalError(`Ruleset not found: ${rulesetPath}`);
  }
  try {
    return await bundleAndLoadRuleset(rulesetPath, { fs, fetch: globalThis.fetch });
  } catch (err) {
    throw new OperationalError(`Failed to load ruleset ${rulesetPath}: ${err.message}`);
  }
}

function normalizeSpectralSource(source) {
  if (typeof source !== 'string') return null;
  if (!source.toLowerCase().startsWith('file:')) return source;
  try {
    return fileURLToPath(source);
  } catch (err) {
    throw new OperationalError(`Cannot interpret Spectral source ${JSON.stringify(source)}: ${err.message}`);
  }
}

function mapSpectralResult(r, relPath, rel) {
  const severity = SEVERITY_NAME[r.severity] ?? 'info';
  const source = normalizeSpectralSource(r.source);
  return {
    file: typeof source === 'string' ? rel(source) : relPath,
    code: String(r.code),
    ...ownerOfCheck(String(r.code)),
    severity,
    message: r.message,
    jsonPath: Array.isArray(r.path) ? r.path : [],
    range: r.range ?? null,
    documentationUrl: r.documentationUrl ?? null,
  };
}

// --------------------------------------------------------------------------------------
// Guide catalogue and finding owners
// --------------------------------------------------------------------------------------

function requireList(document, key, file) {
  const list = document?.[key];
  if (!Array.isArray(list)) throw new Error(`${file} has no ${key} list`);
  return list;
}

// The catalogue joins rules.yaml (the core and profile rule ids an exception may name)
// with coverage.yaml (the repository conventions, and the owner of every check name).
let cachedGuideCatalogue;
function getGuideCatalogue() {
  if (cachedGuideCatalogue) return cachedGuideCatalogue;
  try {
    const coverage = YAML.parse(fs.readFileSync(path.join(HERE, 'coverage.yaml'), 'utf8'));
    const catalogue = YAML.parse(fs.readFileSync(path.join(HERE, '..', 'rules.yaml'), 'utf8'));
    if (coverage?.guide_version !== SUPPORTED_GUIDE_VERSION) {
      throw new Error(
        `coverage.yaml guide_version is ${coverage?.guide_version ?? '(missing)'}, expected ${SUPPORTED_GUIDE_VERSION}`,
      );
    }
    if (catalogue?.version !== SUPPORTED_GUIDE_VERSION) {
      throw new Error(
        `rules.yaml version is ${catalogue?.version ?? '(missing)'}, expected ${SUPPORTED_GUIDE_VERSION}`,
      );
    }

    // Rule id -> 'rule' (core) or 'profile' (draft event profile).
    const rules = new Map();
    for (const [key, kind] of [['rules', 'rule'], ['profile_rules', 'profile']]) {
      for (const rule of requireList(catalogue, key, 'rules.yaml')) rules.set(String(rule.id), kind);
    }

    // Check name -> { guideRule, kind, convention }. Every check has exactly one owner.
    const checkOwners = new Map();
    const own = (check, owner) => {
      if (checkOwners.has(check)) throw new Error(`coverage.yaml gives check ${check} more than one owner`);
      checkOwners.set(check, owner);
    };
    for (const [key, kind] of [['rules', 'rule'], ['profile_rules', 'profile']]) {
      for (const entry of requireList(coverage, key, 'coverage.yaml')) {
        const owner = { guideRule: String(entry.id), kind, convention: null };
        for (const check of [...(entry.spectral_rules ?? []), ...(entry.strict_rules ?? [])]) own(check, owner);
      }
    }
    const conventions = new Set();
    for (const entry of requireList(coverage, 'conventions', 'coverage.yaml')) {
      conventions.add(String(entry.id));
      const owner = { guideRule: null, kind: 'convention', convention: String(entry.id) };
      for (const check of [...(entry.spectral_rules ?? []), ...(entry.strict_rules ?? [])]) own(check, owner);
    }
    for (const entry of requireList(coverage, 'advisory_checks', 'coverage.yaml')) {
      own(entry.check, { guideRule: null, kind: 'advice', convention: null });
    }

    cachedGuideCatalogue = { version: SUPPORTED_GUIDE_VERSION, rules, conventions, checkOwners };
    return cachedGuideCatalogue;
  } catch (err) {
    throw new OperationalError(`Cannot load the supported guide catalogue: ${err.message}`);
  }
}

// The owner of a Spectral check. Check names keep their 0.3.0 numbers (govstack-8.1
// belongs to rule 13.5), so the owner comes from coverage.yaml. A check outside the
// govstack- namespace, from a custom ruleset, has no guide owner.
function ownerOfCheck(code) {
  if (!code.startsWith('govstack-')) return { guideRule: null, kind: null, convention: null };
  const owner = getGuideCatalogue().checkOwners.get(code);
  if (!owner) {
    throw new OperationalError(
      `Check ${code} has no owner in coverage.yaml. Every govstack-* check belongs to a rule, ` +
        'a profile rule, a repository convention or an advice entry there; name a custom check ' +
        'without the govstack- prefix.',
    );
  }
  return owner;
}

// Owners of the driver finding codes whose owner does not depend on the surface kind.
const DRIVER_CODE_CONVENTIONS = {
  'api-index-invalid': 'api-surface-inventory',
  'framework-conflicting-inventory': 'api-surface-inventory',
  'api-declaration-required': 'api-surface-inventory',
  'standard-surface-unverified': 'api-surface-inventory',
  'file-undeclared-spec': 'api-surface-inventory',
  'file-unparseable-spec': 'api-surface-inventory',
  'file-canonical-name': 'one-canonical-openapi-entrypoint',
  'requirements-invalid-marker': 'functional-requirement-traceability',
  'requirements-duplicate-id': 'functional-requirement-traceability',
  'requirements-unkeyed': 'functional-requirement-traceability',
  'coverage-ambiguous-reference': 'functional-requirement-traceability',
  'coverage-without-api': 'functional-requirement-traceability',
  'coverage-empty': 'functional-requirement-traceability',
  'coverage-missing': 'functional-requirement-traceability',
  'coverage-invalid': 'functional-requirement-traceability',
  'coverage-unknown-requirement': 'functional-requirement-traceability',
  'coverage-missing-reference': 'functional-requirement-traceability',
  'coverage-planned': 'functional-requirement-traceability',
  'coverage-missing-requirement': 'functional-requirement-traceability',
  'guide-version': 'declared-guide-conformance-version',
  'guide-profile': 'declared-guide-conformance-version',
  'guide-exception': 'declared-guide-conformance-version',
};

// The owner of a driver finding: the `rule` or `convention` its call site names, else
// the fixed owner of its code. An owner missing from the catalogue is a driver defect.
function ownerOfDriverFinding(code, rule, convention) {
  const { rules, conventions } = getGuideCatalogue();
  if (rule !== null) {
    if (!rules.has(rule)) throw new Error(`driver finding ${code} names rule ${rule}, which is not in rules.yaml`);
    return { guideRule: rule, kind: rules.get(rule), convention: null };
  }
  const slug = convention ?? DRIVER_CODE_CONVENTIONS[code];
  if (!slug) throw new Error(`driver finding ${code} has no owner`);
  if (!conventions.has(slug)) {
    throw new Error(`driver finding ${code} names convention ${slug}, which is not in coverage.yaml`);
  }
  return { guideRule: null, kind: 'convention', convention: slug };
}

// The key an exception names to cover a finding: its core or draft-profile rule id.
// Advice findings have none: they never fail a run, so they never need an exception.
// Convention findings have none: repository conventions take no exceptions.
function exceptionKeyOf(finding) {
  return finding.kind === 'advice' ? null : finding.guideRule;
}

// --------------------------------------------------------------------------------------
// Guide-version declaration & exceptions (convention declared-guide-conformance-version)
// --------------------------------------------------------------------------------------

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const EXCEPTION_KEYS = new Set([
  'rule',
  'scope',
  'rationale',
  'record',
  'reviewedBy',
  'reviewedAt',
  'expiresAt',
]);
const JSON_POINTER_RE = /^(?:\/(?:[^~]|~[01])*)*$/;

function decodeJsonPointer(pointer) {
  if (pointer === '') return [];
  if (typeof pointer !== 'string' || !JSON_POINTER_RE.test(pointer)) return null;
  return pointer
    .slice(1)
    .split('/')
    .map((token) => token.replaceAll('~1', '/').replaceAll('~0', '~'));
}

function applicableException(exceptions, finding) {
  const candidates = exceptions.get(exceptionKeyOf(finding)) ?? [];
  const findingPath = Array.isArray(finding.jsonPath) ? finding.jsonPath.map(String) : [];
  return candidates.find(
    (candidate) =>
      candidate.decodedScope.length <= findingPath.length &&
      candidate.decodedScope.every((token, i) => token === findingPath[i]),
  );
}

function refResource(ref, declaringFile) {
  const hash = ref.indexOf('#');
  const resource = hash === -1 ? ref : ref.slice(0, hash);
  if (!resource) return declaringFile;
  if (/^[a-z][a-z0-9+.-]*:/i.test(resource)) {
    if (resource.toLowerCase().startsWith('file:')) return normalizeSpectralSource(resource);
    try {
      return new URL(resource).href;
    } catch (err) {
      throw new OperationalError(`Cannot interpret external reference ${JSON.stringify(ref)}: ${err.message}`);
    }
  }
  try {
    return path.resolve(path.dirname(declaringFile), decodeURIComponent(resource));
  } catch (err) {
    throw new OperationalError(`Cannot interpret external reference ${JSON.stringify(ref)}: ${err.message}`);
  }
}

function sameResource(left, right) {
  if (left === null || right === null) return false;
  const leftUrl = /^[a-z][a-z0-9+.-]*:/i.test(left);
  const rightUrl = /^[a-z][a-z0-9+.-]*:/i.test(right);
  if (leftUrl || rightUrl) return left === right;
  return path.resolve(left) === path.resolve(right);
}

function refFragmentPath(ref) {
  const hash = ref.indexOf('#');
  if (hash === -1 || hash === ref.length - 1) return [];
  let fragment;
  try {
    fragment = decodeURIComponent(ref.slice(hash + 1));
  } catch (err) {
    throw new OperationalError(`Cannot interpret external reference ${JSON.stringify(ref)}: ${err.message}`);
  }
  return decodeJsonPointer(fragment);
}

async function resolveSpec(resolver, spec) {
  return resolver.resolve(spec.data, {
    baseUri: spec.abs,
    parseResolveResult: (options) => {
      const source = options.targetAuthority.href().replace(/\/$/, '');
      const parser = path.extname(source).toLowerCase() === '.json' ? Parsers.Json : Parsers.Yaml;
      const document = new Document(String(options.result), parser, source);
      options.result = document.data;
      return Promise.resolve(options);
    },
  });
}

function isPathPrefix(prefix, candidate) {
  return prefix.length <= candidate.length && prefix.every((token, i) => token === candidate[i]);
}

function traceReferenceOrigin(graph, targetRef, currentResource, rootPath, findingSource, findingPath, seen) {
  const resource = refResource(targetRef, currentResource);
  const fragmentPath = refFragmentPath(targetRef);
  if (fragmentPath === null) return [];

  if (sameResource(resource, findingSource)) {
    if (!isPathPrefix(fragmentPath, findingPath)) return [];
    return [[...rootPath, ...findingPath.slice(fragmentPath.length)]];
  }

  const traceKey = JSON.stringify([resource, fragmentPath]);
  if (seen.has(traceKey) || !graph.hasNode(resource)) return [];
  seen.add(traceKey);
  const origins = [];
  const refMap = graph.getNodeData(resource)?.refMap ?? {};
  for (const [localPointer, nestedTarget] of Object.entries(refMap)) {
    const localPath = refFragmentPath(localPointer);
    if (localPath === null || !isPathPrefix(fragmentPath, localPath)) continue;
    origins.push(
      ...traceReferenceOrigin(
        graph,
        nestedTarget,
        resource,
        [...rootPath, ...localPath.slice(fragmentPath.length)],
        findingSource,
        findingPath,
        seen,
      ),
    );
  }
  seen.delete(traceKey);
  return origins;
}

// Spectral attributes a resolved finding to the external source fragment. Guide
// exceptions are declared in the root document, so use the resolver graph to
// recover every root occurrence that reaches the exact source fragment. A
// defect is suppressed only when every origin is covered; incomplete provenance
// returns no paths and therefore fails closed.
function declaringPathsForExternalFinding(spec, result, finding, graph) {
  const source = normalizeSpectralSource(result.source);
  if (source === null || sameResource(source, spec.abs)) return [finding.jsonPath];
  if (!graph.hasNode(spec.abs)) return [];

  const origins = [];
  const rootRefMap = graph.getNodeData(spec.abs)?.refMap ?? {};
  for (const [rootPointer, targetRef] of Object.entries(rootRefMap)) {
    const rootPath = refFragmentPath(rootPointer);
    if (rootPath === null) continue;
    origins.push(
      ...traceReferenceOrigin(
        graph,
        targetRef,
        spec.abs,
        rootPath,
        source,
        finding.jsonPath.map(String),
        new Set(),
      ),
    );
  }
  const unique = new Map(origins.map((origin) => [JSON.stringify(origin), origin]));
  return [...unique.values()];
}

// The declared profile (convention declared-guide-conformance-version) vs the run
// profile. An invalid declared value is a finding at the mode's severity; a mismatch
// between a declared legacy surface and the run profile is reported (info when the
// surface could use a gentler run, warn when the legacy run was not earned by a
// declaration).
function checkProfileDeclaration(decl, relPath, findings, severity, runProfile) {
  const declared = decl && typeof decl === 'object' && !Array.isArray(decl) ? decl.profile : undefined;
  if (declared !== undefined && !(typeof declared === 'string' && DECLARED_PROFILES.has(declared))) {
    findings.push(
      driverFinding(
        relPath,
        'guide-profile',
        `x-govstack-api-guide.profile must be "standard" or "legacy", got ${JSON.stringify(declared)}.`,
        { severity },
      ),
    );
    return;
  }
  if (declared === 'legacy' && runProfile !== 'legacy') {
    findings.push(
      driverFinding(
        relPath,
        'guide-profile',
        'surface declares profile legacy; run with --profile legacy to report wire rules at info.',
        { severity: 'info' },
      ),
    );
  } else if (declared !== 'legacy' && runProfile === 'legacy') {
    findings.push(
      driverFinding(
        relPath,
        'guide-profile',
        'legacy profile used for a surface that does not declare profile: legacy.',
        { severity: 'warn' },
      ),
    );
  }
}

function consumeGuideDeclaration(specData, relPath, findings, mode, runProfile) {
  const { version, rules, conventions } = getGuideCatalogue();
  const decl = specData?.info?.['x-govstack-api-guide'];
  const severity = mode === 'conformance' ? 'error' : 'warn';
  checkProfileDeclaration(decl, relPath, findings, severity, runProfile);
  if (!decl || typeof decl !== 'object' || Array.isArray(decl)) {
    findings.push(
      driverFinding(
        relPath,
        'guide-version',
        `Specification must declare info.x-govstack-api-guide.version and rulesetVersion as ${version}.`,
        { severity },
      ),
    );
    return { exceptions: new Map(), rejectedRulePaths: new Set() };
  }
  // Exceptions name rules of the guide version they were written for. A declaration
  // that targets another version has its exceptions ignored, so an exception written
  // against a 0.3.0 rule never suppresses a finding of a rule that owns other checks now.
  const versionMatches = decl.version === version && decl.rulesetVersion === version;
  const notApplied =
    !versionMatches && decl.exceptions !== undefined
      ? ' Exceptions in this declaration are not applied until the version matches.'
      : '';
  if (decl.version !== version) {
    findings.push(
      driverFinding(
        relPath,
        'guide-version',
        `Specification declares guide version ${String(decl.version)}, but this linter supports exactly ${version}.${notApplied}`,
        { severity },
      ),
    );
  }
  if (decl.rulesetVersion !== version) {
    findings.push(
      driverFinding(
        relPath,
        'guide-version',
        `Specification declares ruleset version ${String(decl.rulesetVersion)}, but this linter supports exactly ${version}.${notApplied}`,
        { severity },
      ),
    );
  }
  if (!versionMatches) return { exceptions: new Map(), rejectedRulePaths: new Set() };

  const exceptions = new Map();
  // JSON paths of the `rule` members this function rejects. The Spectral check
  // govstack-20.3-exceptions reports the same mistake at that path, with only the
  // schema keyword that failed. The driver's finding names the value it found, so the
  // Spectral finding there is dropped.
  const rejectedRulePaths = new Set();
  if (decl.exceptions === undefined) return { exceptions, rejectedRulePaths };
  if (!Array.isArray(decl.exceptions)) {
    findings.push(
      driverFinding(relPath, 'guide-exception', 'x-govstack-api-guide.exceptions must be an array.'),
    );
    return { exceptions, rejectedRulePaths };
  }

  const today = new Date();
  for (const [i, item] of decl.exceptions.entries()) {
    const label = `x-govstack-api-guide.exceptions[${i}]`;
    const rulePath = JSON.stringify(['info', 'x-govstack-api-guide', 'exceptions', String(i), 'rule']);
    const problems = [];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      problems.push('must be an object');
    } else {
      const extra = Object.keys(item).filter((key) => !EXCEPTION_KEYS.has(key));
      if (extra.length) problems.push(`has unsupported fields: ${extra.join(', ')}`);
      if (typeof item.rule !== 'string') {
        // YAML reads an unquoted 13.5 as a number, and an unquoted 5.10 as 5.1.
        const isNumber = typeof item.rule === 'number';
        const found = isNumber
          ? `the number ${item.rule}`
          : item.rule === undefined
            ? 'no rule'
            : JSON.stringify(item.rule);
        const yamlNote = isNumber ? '. YAML reads an unquoted 5.10 as the number 5.1' : '';
        problems.push(`rule must be a quoted string such as "13.5" (found ${found})${yamlNote}`);
        rejectedRulePaths.add(rulePath);
      } else if (conventions.has(item.rule)) {
        problems.push(
          `names ${item.rule}, which is a repository convention. ` +
            'Repository conventions take no exceptions: name a core or draft-profile rule',
        );
        rejectedRulePaths.add(rulePath);
      } else if (!rules.has(item.rule)) {
        problems.push(
          `names ${item.rule}, which is not a core or draft-profile rule in guide ${version}`,
        );
        rejectedRulePaths.add(rulePath);
      }
      const decodedScope = decodeJsonPointer(item.scope);
      if (decodedScope === null) problems.push('scope must be a valid RFC 6901 JSON Pointer');
      if (typeof item.rationale !== 'string' || item.rationale.trim().length < 10) {
        problems.push('requires a substantive rationale');
      }
      if (!isHttpsUrl(item.record)) problems.push('record must be an HTTPS link to the exception record');
      if (typeof item.reviewedBy !== 'string' || item.reviewedBy.trim().length < 2) {
        problems.push('reviewedBy is required');
      }
      if (!DATE_RE.test(item.reviewedAt ?? '')) problems.push('reviewedAt must be YYYY-MM-DD');
      if (!DATE_RE.test(item.expiresAt ?? '')) problems.push('expiresAt must be YYYY-MM-DD');
      if (DATE_RE.test(item.reviewedAt ?? '') && DATE_RE.test(item.expiresAt ?? '')) {
        const reviewed = new Date(`${item.reviewedAt}T00:00:00Z`);
        const expires = new Date(`${item.expiresAt}T23:59:59Z`);
        if (reviewed > expires) problems.push('expiresAt must be after reviewedAt');
        if (expires < today) problems.push('exception has expired');
      }
      const duplicate = (exceptions.get(item.rule) ?? []).some(
        (candidate) => candidate.scope === item.scope,
      );
      if (duplicate) problems.push(`duplicates exception for rule ${item.rule} at scope ${item.scope}`);
    }
    if (problems.length) {
      findings.push(
        driverFinding(relPath, 'guide-exception', `${label} ${problems.join('; ')}.`),
      );
      continue;
    }
    const candidates = exceptions.get(item.rule) ?? [];
    candidates.push({ ...item, decodedScope: decodeJsonPointer(item.scope) });
    exceptions.set(item.rule, candidates);
  }
  return { exceptions, rejectedRulePaths };
}

// --------------------------------------------------------------------------------------
// Reporting
// --------------------------------------------------------------------------------------

function locationOf(finding) {
  if (finding.range && finding.range.start) {
    return `${finding.range.start.line + 1}:${finding.range.start.character + 1}`;
  }
  return null;
}

// Text label for what a finding reports against: a core rule, a profile rule, a
// repository convention, or advice. A custom check outside the govstack- namespace
// has no label.
function ownerLabel(finding) {
  if (finding.kind === 'advice') return ' (advice)';
  if (finding.kind === 'convention') return ` (convention: ${finding.convention})`;
  if (finding.kind === 'profile') return ` (profile §${finding.guideRule})`;
  return finding.guideRule ? ` (§${finding.guideRule})` : '';
}

function groupFindings(findings) {
  const groups = new Map();
  for (const f of findings) {
    let g = groups.get(f.code);
    if (!g) {
      g = {
        code: f.code,
        guideRule: f.guideRule,
        kind: f.kind,
        convention: f.convention,
        severity: f.severity,
        severityNum: SEVERITY_NUM[f.severity] ?? 2,
        message: f.message,
        documentationUrl: f.documentationUrl,
        locations: [],
        count: 0,
      };
      groups.set(f.code, g);
    }
    g.count += 1;
    const loc = locationOf(f);
    if (loc && g.locations.length < 5) g.locations.push(loc);
  }
  return [...groups.values()].sort(
    (a, b) => a.severityNum - b.severityNum || a.code.localeCompare(b.code),
  );
}

function renderText(report) {
  const { files, notices, suppressed, summary, failOn, mode, failed, noSpecBanner } = report;
  const lines = [];

  if (noSpecBanner) {
    lines.push('════════════════════════════════════════════════════════════════');
    lines.push('  NOTICE: no API spec files found to lint.');
    lines.push('  Expected api/openapi.yaml and/or api/asyncapi.yaml.');
    lines.push('════════════════════════════════════════════════════════════════');
  }

  for (const f of files) {
    if (f.findings.length === 0) continue;
    lines.push('');
    lines.push(f.path);
    for (const g of groupFindings(f.findings)) {
      lines.push(`  [${g.severity}] ${g.code}${ownerLabel(g)} ×${g.count}`);
      lines.push(`    ${g.message}`);
      if (g.locations.length) {
        const hidden = g.count - g.locations.length;
        const more = hidden > 0 ? `, ${hidden} more; use \`--format json\`` : '';
        lines.push(`    at ${g.locations.join(', ')}${more}`);
      }
      if (g.documentationUrl) lines.push(`    docs: ${g.documentationUrl}`);
    }
  }

  if (suppressed.length) {
    lines.push('');
    lines.push(`Suppressed (${suppressed.length}) — excepted via info.x-govstack-api-guide:`);
    for (const s of suppressed) {
      const records = s.exceptionRecords?.length
        ? s.exceptionRecords
        : s.exceptionRecord
          ? [s.exceptionRecord]
          : [];
      const record = records.length > 1
        ? `records: ${records.join(', ')}`
        : `record: ${records[0] ?? '(none)'}`;
      lines.push(`  [${s.severity}] ${s.code}${ownerLabel(s)} — ${s.file} — ${record}`);
    }
  }

  if (notices.length) {
    lines.push('');
    lines.push(`Notices (${notices.length}):`);
    for (const n of notices) lines.push(`  - ${n}`);
  }

  lines.push('');
  const advice = summary.advice ? `; ${summary.advice} advice (never fails the run)` : '';
  lines.push(
    `Summary: ${summary.filesLinted} file(s) linted; ${summary.errors} error(s), ` +
      `${summary.warnings} warning(s), ${summary.info} info; ${summary.suppressed} suppressed${advice}.`,
  );
  lines.push(`Result: ${failed ? 'FAIL' : 'PASS'} (mode=${mode}, fail-on=${failOn}).`);
  return lines.join('\n');
}

function renderJson(report) {
  const { files, notices, summary, failOn, mode, failed } = report;
  return JSON.stringify(
    {
      files: files.map((f) => ({
        path: f.path,
        findings: f.findings.map((x) => ({
          code: x.code,
          guideRule: x.guideRule,
          kind: x.kind,
          convention: x.convention,
          severity: x.severity,
          message: x.message,
          path: x.jsonPath,
          range: x.range,
          documentationUrl: x.documentationUrl,
        })),
        suppressed: f.suppressed.map((x) => ({
          code: x.code,
          guideRule: x.guideRule,
          kind: x.kind,
          convention: x.convention,
          severity: x.severity,
          message: x.message,
          path: x.jsonPath,
          range: x.range,
          documentationUrl: x.documentationUrl,
          exceptionRecord: x.exceptionRecord,
          exceptionRecords: x.exceptionRecords,
        })),
      })),
      notices,
      summary,
      failOn,
      mode,
      failed,
    },
    null,
    2,
  );
}

// --------------------------------------------------------------------------------------
// Main
// --------------------------------------------------------------------------------------

async function main(argv) {
  const values = parseCliArgs(argv);
  if (values.help) {
    process.stdout.write(USAGE);
    return 0;
  }
  const cfg = resolveConfig(values);
  const rel = (p) => {
    const r = path.relative(cfg.repoRoot, p);
    return r === '' || r.startsWith('..') ? p : r;
  };

  const findings = [];
  const suppressed = [];
  const notices = [];
  getGuideCatalogue();

  // --- Discover and load declared spec files -------------------------------------------
  const discovery = await discoverApiDeclarations(cfg, rel, findings, notices);
  const specs = await loadDeclaredSpecs(discovery.declarations, rel, findings);
  const hasDeclaredSurface = discovery.declarations.length > 0 || discovery.standardSurfaces.length > 0;

  // --- File-tree checks (repository conventions, profile rules 3.2/3.3) ---------------
  const explicitSpecs = Boolean(cfg.openapiPath || cfg.asyncapiPath);
  const skipAbs = new Set(discovery.declarations.map((entry) => path.resolve(entry.abs)));
  skipAbs.add(path.join(cfg.repoRoot, 'api', 'swagger.yaml'));
  skipAbs.add(path.join(cfg.repoRoot, 'api', 'swagger.json'));
  if (!explicitSpecs) {
    await checkLegacySwagger(cfg.repoRoot, rel, findings);
    await scanDivergentCopies(cfg.repoRoot, skipAbs, rel, findings);
  }
  const exampleSpecs = explicitSpecs ? [] : await discoverExampleSpecs(cfg.repoRoot, skipAbs, rel);
  const frameworkCoverage = (api) => checkFramework(cfg.repoRoot, api, HTTP_METHODS, (file, code, message, severity) => {
    findings.push(driverFinding(file, `framework-${code}`, message, {
      convention: 'functional-requirement-traceability', severity,
    }));
  });
  if (cfg.layout === 'guide') {
    await validateRequirementCoverage(cfg, specs, hasDeclaredSurface, discovery.noApi, rel, findings, notices);
  } else if (!specs.length) {
    await frameworkCoverage(null);
  }
  if (discovery.noApi) notices.push('api/index.yaml explicitly declares that this BB exposes no API surface.');
  for (const surface of discovery.standardSurfaces) {
    const message =
      `Standard-defined API surface "${surface.name}" is inventoried at ${surface.reference}; ` +
      'its protocol-specific conformance is not evaluated by this OpenAPI/AsyncAPI linter.';
    if (cfg.mode === 'conformance') {
      findings.push(
        driverFinding(
          'api/index.yaml',
          'standard-surface-unverified',
          `${message} Conformance remains blocked until GovStack approves a standard-surface registry or profile.`,
        ),
      );
    } else {
      notices.push(message);
    }
  }

  const noSpec = !hasDeclaredSurface;

  // --- Spectral + base validators + guide declaration -----------------------------------
  let spectral;
  const spectralFindingStates = new Map();
  for (const spec of [...specs, ...exampleSpecs]) {
    const relSpec = rel(spec.abs);

    // Guide declaration: version comparison + exception set for this spec.
    const { exceptions, rejectedRulePaths } = consumeGuideDeclaration(
      spec.data,
      relSpec,
      findings,
      cfg.mode,
      cfg.profile,
    );

    // Base validator (rule 2.1, profile rule 3.4).
    if (!cfg.skipValidators) {
      await runBaseValidator(spec.kind, spec.abs, rel, findings, notices, cfg.mode);
    }

    // Spectral.
    if (!spectral) {
      const ruleset = await loadRuleset(cfg.rulesetPath);
      // Every govstack-* check must have an owner, whether or not it fires on this spec.
      for (const code of Object.keys(ruleset.rules)) ownerOfCheck(code);
      spectral = new Spectral();
      spectral.setRuleset(ruleset);
    }
    const doc = new Document(spec.content, Parsers.Yaml, spec.abs);
    let resolved;
    try {
      // Use a fresh resolver so its graph retains the complete transitive
      // refMap. Reusing Spectral's cache would omit nested edges on later passes.
      resolved = await resolveSpec(createHttpAndFileResolver(), spec);
    } catch (err) {
      throw new OperationalError(`Cannot map reference origins for ${relSpec}: ${err.message}`);
    }
    const referenceGraph = resolved.graph;
    if (cfg.layout === 'framework' && spec === specs[0]) {
      await frameworkCoverage(resolved.result);
    }
    let results;
    try {
      results = await spectral.run(doc);
    } catch (err) {
      throw new OperationalError(`Spectral failed on ${relSpec}: ${err.message}`);
    }

    for (const r of results) {
      const finding = mapSpectralResult(r, relSpec, rel);
      // The driver already reported this exception's `rule` as a guide-exception finding.
      if (
        finding.code === 'govstack-20.3-exceptions' &&
        finding.file === relSpec &&
        rejectedRulePaths.has(JSON.stringify(finding.jsonPath.map(String)))
      ) {
        continue;
      }
      const findingKey = JSON.stringify([
        finding.file,
        finding.code,
        finding.severity,
        finding.message,
        finding.jsonPath,
      ]);
      const declaringPaths = declaringPathsForExternalFinding(spec, r, finding, referenceGraph);
      // A finding without an exception key (advice, or a custom check) is never suppressed.
      const occurrenceExceptions = exceptionKeyOf(finding)
        ? declaringPaths.map((jsonPath) => applicableException(exceptions, { ...finding, jsonPath }))
        : [];
      const allOccurrencesExcepted = occurrenceExceptions.length > 0 && occurrenceExceptions.every(Boolean);
      let state = spectralFindingStates.get(findingKey);
      if (!state) {
        state = { finding, unsuppressed: false, exceptionRecords: new Set() };
        spectralFindingStates.set(findingKey, state);
      }
      if (allOccurrencesExcepted) {
        for (const exception of occurrenceExceptions) state.exceptionRecords.add(exception.record);
      } else {
        state.unsuppressed = true;
      }
    }

  }

  for (const state of spectralFindingStates.values()) {
    if (state.unsuppressed) findings.push(state.finding);
    else {
      const exceptionRecords = [...state.exceptionRecords];
      suppressed.push({
        ...state.finding,
        exceptionRecord: exceptionRecords[0] ?? null,
        exceptionRecords,
      });
    }
  }

  // --- Assemble per-file report --------------------------------------------------------
  const fileMap = new Map();
  const ensureFile = (p) => {
    let e = fileMap.get(p);
    if (!e) {
      e = { path: p, findings: [], suppressed: [] };
      fileMap.set(p, e);
    }
    return e;
  };
  // Present specs appear first, in a deterministic order, even when clean.
  for (const spec of [...specs, ...exampleSpecs]) ensureFile(rel(spec.abs));
  for (const f of findings) ensureFile(f.file).findings.push(f);
  for (const s of suppressed) ensureFile(s.file).suppressed.push(s);
  const files = [...fileMap.values()];

  // --- Summary + threshold verdict -----------------------------------------------------
  // Advice findings are counted by severity but never fail the run: good-practice and
  // CFR-proposal checks carry no conformance weight, whatever --fail-on says.
  const threshold = FAIL_ON_THRESHOLD[cfg.failOn];
  let errors = 0;
  let warnings = 0;
  let info = 0;
  let advice = 0;
  let failed = false;
  for (const f of findings) {
    const n = SEVERITY_NUM[f.severity] ?? 2;
    if (n === 0) errors += 1;
    else if (n === 1) warnings += 1;
    else if (n === 2) info += 1;
    if (f.kind === 'advice') advice += 1;
    else if (n <= threshold) failed = true;
  }

  const report = {
    files,
    notices,
    suppressed,
    summary: {
      filesLinted: specs.length + exampleSpecs.length,
      errors,
      warnings,
      info,
      suppressed: suppressed.length,
      advice,
    },
    failOn: cfg.failOn,
    mode: cfg.mode,
    failed,
    noSpecBanner: noSpec && !discovery.noApi,
  };

  const output = cfg.format === 'json' ? renderJson(report) : renderText(report);
  process.stdout.write(`${output}\n`);

  return failed ? 1 : 0;
}

main(process.argv.slice(2))
  .then((code) => process.exit(code))
  .catch((err) => {
    if (err instanceof OperationalError) {
      process.stderr.write(`error: ${err.message}\n`);
    } else {
      process.stderr.write(`error: unexpected failure: ${err?.stack ?? err}\n`);
    }
    process.exit(2);
  });
