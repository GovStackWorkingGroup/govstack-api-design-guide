/**
 * Cycle-safe recursive JSON Schema walker (Draft 2020-12 aware, tolerant of
 * older drafts). Shared internal for the schema-oriented GovStack functions.
 *
 * Not a Spectral function; imported by function modules only.
 *
 * Spectral resolves `$ref`s before a rule runs (unless `resolved: false`), so a
 * recursive schema (`Person.friend -> Person`) becomes a genuine circular JS
 * object. The walker guards against this with a WeakSet keyed on node identity:
 * every distinct schema object is visited at most once, at the first path it is
 * reached by. That also de-duplicates schemas shared across the document.
 */

import { isObject } from './util.js';

// keyword -> single subschema
const SUBSCHEMA_KEYS = [
  'additionalProperties',
  'unevaluatedProperties',
  'additionalItems',
  'unevaluatedItems',
  'contains',
  'not',
  'if',
  'then',
  'else',
  'propertyNames',
];
// keyword -> { name: subschema }
const MAP_KEYS = ['properties', 'patternProperties', 'dependentSchemas', '$defs', 'definitions'];
// keyword -> [ subschema ]
const ARRAY_KEYS = ['allOf', 'anyOf', 'oneOf', 'prefixItems'];

/**
 * Visit every subschema of `root`, including `root` itself.
 * @param {unknown} root - a JSON Schema object (anything else is a no-op).
 * @param {(node: object, path: (string|number)[]) => void} visit
 *        Called once per schema node. `path` is relative to `root`.
 * @param {{ maxDepth?: number, skipKeys?: string[], skipEnumGuards?: boolean }} [opts]
 *        `skipKeys` names keywords whose subschemas are not descended into,
 *        for example `['not']` for rules where a negated subschema is an
 *        exclusion rather than a description of data. A node skipped there is
 *        still visited if it is also reachable by another path.
 */
export function walkSchema(root, visit, opts = {}) {
  if (!isObject(root) || typeof visit !== 'function') return;
  const seen = new WeakSet();
  const maxDepth = Number.isInteger(opts.maxDepth) ? opts.maxDepth : 200;
  const skip = new Set(Array.isArray(opts.skipKeys) ? opts.skipKeys : []);

  const recur = (node, path, depth) => {
    if (!isObject(node) || seen.has(node) || depth > maxDepth) return;
    // Skip before marking seen so a reference used as actual data is still visited.
    if (opts.skipEnumGuards && narrowsOpenProperty(root, path, node)) return;
    seen.add(node);

    visit(node, path);

    for (const key of MAP_KEYS) {
      if (skip.has(key)) continue;
      const m = node[key];
      if (isObject(m)) {
        for (const name of Object.keys(m)) recur(m[name], [...path, key, name], depth + 1);
      }
    }
    for (const key of ARRAY_KEYS) {
      if (skip.has(key)) continue;
      const a = node[key];
      if (Array.isArray(a)) a.forEach((sub, i) => recur(sub, [...path, key, i], depth + 1));
    }
    for (const key of SUBSCHEMA_KEYS) {
      if (skip.has(key)) continue;
      if (isObject(node[key])) recur(node[key], [...path, key], depth + 1);
    }
    const items = skip.has('items') ? undefined : node.items;
    if (Array.isArray(items)) {
      items.forEach((sub, i) => recur(sub, [...path, 'items', i], depth + 1));
    } else if (isObject(items)) {
      recur(items, [...path, 'items'], depth + 1);
    }
  };

  recur(root, [], 0);
}

/**
 * Visit every declared property across all subschemas of `root`.
 * @param {unknown} root
 * @param {(name: string, propSchema: unknown, path: (string|number)[]) => void} cb
 *        `path` points at the property schema (…/properties/<name>).
 * @param {{ maxDepth?: number, skipKeys?: string[] }} [opts] passed to walkSchema.
 */
export function forEachProperty(root, cb, opts = {}) {
  if (typeof cb !== 'function') return;
  walkSchema(root, (node, path) => {
    const props = node.properties;
    if (isObject(props)) {
      for (const name of Object.keys(props)) cb(name, props[name], [...path, 'properties', name]);
    }
  }, opts);
}

/** Conditional predicates and exclusions do not declare a vocabulary. */
export const ENUM_WALK = { skipKeys: ['not', 'if', 'contains'], skipEnumGuards: true };

// Spectral walks the resolved schema. Check the source path too, since a
// reusable schema can come straight from a file without a components alias.
export function isReusableSchema(context, path) {
  if (path[0] === 'components' && path[1] === 'schemas') return true;
  let source = context?.document?.data;
  for (const key of path) {
    source = source?.[key];
    if (typeof source?.$ref === 'string') return !source.$ref.startsWith('#');
  }
  return false;
}

/** A conditional may narrow the known values of an enclosing open property. */
function narrowsOpenProperty(root, path, node) {
  if (Object.hasOwn(node, 'x-extensible-enum') || path.at(-2) !== 'properties' || !Array.isArray(node.enum)) return false;
  const branch = path.length - 3;
  if (!['then', 'else'].includes(path[branch])) return false;
  const parent = path.slice(0, branch).reduce((schema, key) => schema[key], root);
  if (!Object.hasOwn(parent, 'if')) return false;
  const property = path.at(-1);
  let index = branch;
  while (true) {
    const owner = path.slice(0, index).reduce((schema, key) => schema[key], root);
    const declared = owner.properties?.[property];
    if (declared !== undefined) {
      const known = declared?.['x-extensible-enum'];
      return Array.isArray(known) && !declared.enum && node.enum.every((value) => known.includes(value));
    }
    if (path[index - 2] !== 'allOf' || !Number.isInteger(path[index - 1])) return false;
    index -= 2;
  }
}
