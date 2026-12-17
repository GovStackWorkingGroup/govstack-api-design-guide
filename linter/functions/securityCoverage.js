import { isObject } from './lib/util.js';

const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

/**
 * securityCoverage — check that operations are authenticated (or explicitly
 * opted out).
 *
 * Two modes:
 *
 * mode "covered" (default) — `given` is the document root (`$`). A nonempty
 *   root security requirement is mandatory. An operation-level security: []
 *   counts as an explicit opt-out. With requireSchemes, check references too.
 *   options: { requireSchemes?: boolean }
 *
 * mode "none" — `given` is a single operation (e.g. the /health GET). The
 *   operation MUST declare `security: []` (explicitly unauthenticated).
 *   options: { mode: "none" }
 *
 * @param {unknown} targetVal
 * @param {object} options
 * @param {{path?: (string|number)[]}} [context]
 * @returns {{message:string, path:(string|number)[]}[]|undefined}
 */
export default function securityCoverage(targetVal, options, context) {
  if (!isObject(targetVal)) return;
  const opts = options && typeof options === 'object' ? options : {};
  const base = context && Array.isArray(context.path) ? context.path : [];

  if (opts.mode === 'none') {
    const sec = targetVal.security;
    if (!Array.isArray(sec) || sec.length !== 0) {
      return [{ message: 'operation must be unauthenticated (declare security: [])', path: [...base] }];
    }
    return;
  }

  // mode "covered": targetVal is the document root.
  const results = [];
  const components = isObject(targetVal.components) ? targetVal.components : {};
  const schemes = isObject(components.securitySchemes) ? Object.keys(components.securitySchemes) : [];

  if (opts.requireSchemes === true && schemes.length === 0) {
    results.push({ message: 'components.securitySchemes must declare at least one scheme', path: [...base, 'components', 'securitySchemes'] });
  }

  function checkSecurity(security, path, root) {
    if (!Array.isArray(security) || (root && (!security.length || security.some(entry => !isObject(entry) || !Object.keys(entry).length)))) {
      results.push({ message: root ? 'each root security alternative must reference a security scheme' : 'security override must be an array', path });
      return;
    }
    if (!opts.requireSchemes) return;
    security.forEach((entry, index) => {
      if (!isObject(entry)) return;
      for (const name of Object.keys(entry)) {
        if (!schemes.includes(name)) {
          results.push({ message: `security scheme "${name}" is not declared in components.securitySchemes`, path: [...path, index, name] });
        }
      }
    });
  }

  checkSecurity(targetVal.security, [...base, 'security'], true);
  const paths = isObject(targetVal.paths) ? targetVal.paths : {};
  for (const [pathKey, pathItem] of Object.entries(paths)) {
    if (!isObject(pathItem)) continue;
    for (const method of HTTP_METHODS) {
      const op = pathItem[method];
      if (!isObject(op)) continue;
      if (op.security !== undefined) {
        checkSecurity(op.security, [...base, 'paths', pathKey, method, 'security'], false);
      }
    }
  }

  return results.length ? results : undefined;
}
