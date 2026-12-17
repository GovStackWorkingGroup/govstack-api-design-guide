import fs from 'node:fs/promises';
import path from 'node:path';
import YAML from 'yaml';

export const FRAMEWORK_API = 'resources/api.yml';
const STATUSES = new Set(['DRAFT', 'CANDIDATE', 'ACCEPTED', 'PUBLISHED', 'WITHDRAWN', 'DEPRECATED']);
const INTERACTIONS = new Set([
  'SERVICE_API', 'CONSUMED_API', 'PROTOCOL', 'EVENT', 'USER_INTERFACE', 'DEVICE', 'FILE', 'INTERNAL',
]);

async function entries(root, dir) {
  try {
    return await fs.readdir(path.join(root, dir), { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function functionalityFiles(root) {
  const dirs = ['modules/core/functionalities'];
  for (const entry of await entries(root, 'modules/extensions')) {
    if (entry.isDirectory()) dirs.push(`modules/extensions/${entry.name}/functionalities`);
  }
  const files = [];
  for (const dir of dirs) {
    for (const entry of await entries(root, dir)) {
      if (entry.isFile() && entry.name.endsWith('.md')) files.push(`${dir}/${entry.name}`);
    }
  }
  return files.sort();
}

function requirements(markdown) {
  const match = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)^---[ \t]*\r?$/m.exec(markdown);
  if (!match || match.index !== 0) return null;
  try {
    const doc = YAML.parseDocument(match[1]);
    if (doc.errors.length || doc.warnings.length) return null;
    const list = doc.toJS()?.requirements;
    return Array.isArray(list) ? list : null;
  } catch {
    return null;
  }
}

function indexOperations(api, methods, report) {
  const operations = new Map();
  let count = 0;
  for (const [route, item] of Object.entries(api.paths ?? {})) {
    if (!route.startsWith('/')) continue;
    for (const method of methods) {
      if (item?.[method] === undefined) continue;
      count++;
      const location = `${method.toUpperCase()} ${route}`;
      const id = item[method]?.operationId;
      if (typeof id !== 'string' || !id.trim()) {
        report(FRAMEWORK_API, 'missing-operation-id', `${location} requires an operationId.`);
      } else if (operations.has(id)) {
        report(FRAMEWORK_API, 'duplicate-operation-id', `${location} shares operationId ${id} with ${operations.get(id)}.`);
      } else {
        operations.set(id, location);
      }
    }
  }
  if (!count) report(FRAMEWORK_API, 'no-operations', 'Expected at least one OpenAPI paths operation.');
  return operations;
}

// A provisional link is useful to authors but has no published requirement behind it.
export async function checkFramework(root, api, methods, report) {
  const operations = api ? indexOperations(api, methods, report) : null;
  const published = new Set();
  const provisional = new Set();
  const ids = new Set();
  const files = await functionalityFiles(root);
  if (!files.length) {
    report('modules', 'files-missing', 'Expected functionality Markdown files in the core or extension modules.');
  }
  for (const file of files) {
    const list = requirements(await fs.readFile(path.join(root, file), 'utf8'));
    if (!list) {
      report(file, 'invalid-metadata', 'Expected YAML front matter with a requirements array.');
      continue;
    }
    for (const [i, requirement] of list.entries()) {
      const { id, status, interaction, api_operation_id: target } = requirement ?? {};
      const label = `requirements[${i}]`;
      const invalid = message => report(file, 'invalid-metadata', `${label} ${message}`);
      if (!STATUSES.has(status)) {
        invalid('requires a recognised status.');
        continue;
      }
      if (id != null && id !== '') {
        if (!['string', 'number'].includes(typeof id) || !/^[1-9]\d*$/.test(String(id))) {
          invalid('requires a positive integer id when numbered.');
        } else if (ids.has(String(id))) {
          invalid(`duplicates requirement id ${id}.`);
        } else {
          ids.add(String(id));
        }
      } else if (['ACCEPTED', 'PUBLISHED', 'DEPRECATED'].includes(status)) {
        invalid(`requires an id for status ${status}.`);
      }
      if (interaction != null && !INTERACTIONS.has(interaction)) {
        invalid('has an unknown interaction.');
        continue;
      }
      if (target != null && typeof target !== 'string') {
        invalid('requires a string api_operation_id when supplied.');
        continue;
      }
      if (status === 'WITHDRAWN' || status === 'DEPRECATED') continue;
      // Interaction is optional. An explicit link can identify an unclassified service.
      if (interaction == null ? !target?.trim() : interaction !== 'SERVICE_API') continue;
      const severity = status === 'PUBLISHED' ? 'error' : 'warn';
      if (!target?.trim()) {
        report(file, 'missing-link', `${label} (${status}) needs api_operation_id.`, severity);
      } else if (operations && !operations.has(target)) {
        report(file, 'unknown-operation', `${label} (${status}) names unknown operation ${target}.`, severity);
      } else {
        (status === 'PUBLISHED' ? published : provisional).add(target);
      }
    }
  }
  for (const [id, location] of operations ?? []) {
    if (published.has(id)) continue;
    if (provisional.has(id)) {
      report(FRAMEWORK_API, 'provisional-operation', `${location} (${id}) has only provisional requirements.`, 'warn');
    } else {
      report(FRAMEWORK_API, 'unlinked-operation', `${location} (${id}) has no active service requirement.`);
    }
  }
}
