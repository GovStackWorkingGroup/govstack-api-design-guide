import { isObject } from './lib/util.js';

const METHODS = ['get', 'put', 'post', 'delete', 'patch', 'options', 'head', 'trace'];
const SUCCESS_STATUS = /^2(?:\d{2}|XX)$/;

/**
 * s18-deprecatedHeaders — guide 18.5: operations marked `deprecated: true`
 * MUST return a Deprecation header (RFC 9745) and a migration Link
 * on their 2xx responses. Sunset applies only if removal is planned.
 *
 * `given` should be `$.paths`. Walks operations directly (rather than
 * filtering via a `given` JSONPath filter chained after a bracketed method
 * list) because that chained-filter form does not select reliably in this
 * Spectral/nimma version - see the comment on govstack-18.5 in s18.yaml.
 *
 * Only checks header PRESENCE; the RFC 9745/8594 structured-field VALUE
 * syntax is not checkable from a static header declaration.
 *
 * @param {unknown} targetVal - the paths object.
 * @param {object} options
 * @param {{path?: (string|number)[]}} [context]
 * @returns {{message:string, path:(string|number)[]}[]|undefined}
 */
export default function deprecatedHeaders(targetVal, options, context) {
  if (!isObject(targetVal)) return;
  const base = context && Array.isArray(context.path) ? context.path : [];
  const results = [];

  for (const [pathKey, pathItem] of Object.entries(targetVal)) {
    if (!isObject(pathItem)) continue;
    for (const method of METHODS) {
      const operation = pathItem[method];
      if (!isObject(operation) || operation.deprecated !== true) continue;
      const responses = operation.responses;
      if (!isObject(responses)) continue;
      for (const [status, response] of Object.entries(responses)) {
        if (!SUCCESS_STATUS.test(status) || !isObject(response)) continue;
        const headers = isObject(response.headers)
          ? Object.keys(response.headers).map((h) => h.toLowerCase())
          : [];
        const here = [...base, pathKey, method, 'responses', status];
        const subject = `${status} response of deprecated operation "${method.toUpperCase()} ${pathKey}"`;
        if (options?.sunset) {
          if (!headers.includes('sunset')) {
            results.push({ message: `${subject} must declare a "Sunset" header if removal is planned`, path: here });
          }
          continue;
        }
        for (const name of ['Deprecation', 'Link']) {
          if (!headers.includes(name.toLowerCase())) {
            results.push({ message: `${subject} must declare a "${name}" header`, path: here });
          }
        }
      }
    }
  }

  return results.length ? results : undefined;
}
