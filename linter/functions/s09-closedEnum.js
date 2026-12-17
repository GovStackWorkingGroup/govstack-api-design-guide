import { walkSchema, ENUM_WALK, isReusableSchema } from './lib/schemaWalk.js';
import { isObject } from './lib/util.js';
import { isRequestOnlySelectorEnum, isPathOnlyEnum } from './lib/requestOnlySelectors.js';

/**
 * s09-closedEnum — PROXY for §9.8 (no closed enums for growing sets). Flags
 * every closed string `enum` that offers no forward-compatibility escape hatch,
 * i.e. that lacks a catch-all
 * fallback member (UNKNOWN / OTHER / UNSPECIFIED).
 *
 * It CANNOT tell whether a value set is "expected to grow", so it also flags
 * truly-fixed enums (ISO codes, etc.) that §9.8 explicitly permits — hence this
 * is an info-level proxy the reviewer must judge, not a hard error.
 *
 * Closed `sort` and `fields` enums proven to be request-only are permitted:
 * accepting another selector later is a compatible input expansion. A schema
 * also emitted in a response, callback, webhook, or message is not exempted.
 *
 * An enum under `not` lists excluded values, not a vocabulary, so `not`
 * subtrees are skipped. Conditional predicates and proven narrowings of
 * open fields do not introduce vocabularies. Path-only identifiers are skipped.
 *
 * `given` should select a schema (e.g. `$.components.schemas[*]`). Cycle-safe.
 *
 * options:
 *   fallbackMembers {string[]} enum members that count as a fallback
 *                              (default UNKNOWN/OTHER/UNSPECIFIED, case-insensitive).
 *   reusableAdviceOnly {boolean} restrict ordinary advice to reusable or external schemas.
 *   extensionKey    {string}   open vocabulary annotation (default
 *                              "x-extensible-enum").
 *
 * @param {unknown} targetVal - a JSON Schema.
 * @param {object} [options]
 * @param {{path?: (string|number)[]}} [context]
 * @returns {{message:string, path:(string|number)[]}[]|undefined}
 */
const DEFAULT_FALLBACKS = ['UNKNOWN', 'OTHER', 'UNSPECIFIED'];

export default function s09ClosedEnum(targetVal, options, context) {
  if (!isObject(targetVal)) return;
  const opts = isObject(options) ? options : {};
  const fallbacks = new Set(
    (Array.isArray(opts.fallbackMembers) ? opts.fallbackMembers : DEFAULT_FALLBACKS).map((s) =>
      String(s).toLowerCase(),
    ),
  );
  const extKey = typeof opts.extensionKey === 'string' ? opts.extensionKey : 'x-extensible-enum';
  const base = context && Array.isArray(context.path) ? context.path : [];
  const results = [];

  walkSchema(targetVal, (node, path) => {
    if (Object.hasOwn(node, extKey)) {
      if (!Array.isArray(node[extKey]) || Array.isArray(node.enum)) {
        results.push({
          message: !Array.isArray(node[extKey])
            ? `${extKey} must list known values in an array (§9.8)`
            : `${extKey} cannot open a closed enum; remove enum to allow future values (§9.8)`,
          path: [...base, ...path, extKey],
        });
      }
      return;
    }
    // Inline bodies and event payloads get the extension shape check only.
    if (!Array.isArray(node.enum) || node.enum.length === 0) return;
    if (opts.reusableAdviceOnly && !isReusableSchema(context, [...base, ...path])) return;
    if (isPathOnlyEnum(context, node)) return;
    if (isRequestOnlySelectorEnum(context, node)) return;
    if (!node.enum.every((v) => typeof v === 'string')) return; // only string enums grow
    if (node.enum.some((v) => fallbacks.has(v.toLowerCase()))) return; // has a fallback member
    results.push({
      message:
        `closed enum ${JSON.stringify(node.enum)} has no ` +
        `UNKNOWN/OTHER fallback member; if this value set may grow, open it (§9.8). Truly-fixed sets may ignore.`,
      path: [...base, ...path, 'enum'],
    });
  }, ENUM_WALK);

  return results.length ? results : undefined;
}
