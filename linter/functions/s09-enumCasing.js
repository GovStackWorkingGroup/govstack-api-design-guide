import { walkSchema, ENUM_WALK, isReusableSchema } from './lib/schemaWalk.js';
import { isObject, toRegExp } from './lib/util.js';
import { isSelectorEnum, isPathOnlyEnum } from './lib/requestOnlySelectors.js';

/**
 * s09-enumCasing — PROXY for §9.2 (SCREAMING_SNAKE_CASE enum values). Flags
 * string `enum` and `x-extensible-enum` members outside SCREAMING_SNAKE_CASE, minus the carve-outs
 * §9.2 lists for values whose form is fixed by another rule or an external
 * standard:
 *
 *   - BCP 47 language tags, reverse-DNS identifiers (error codes, event types),
 *     and media types, matched by `allowPattern`;
 *   - the JOSE/COSE
 *     algorithm and curve names that are not already SCREAMING_SNAKE_CASE,
 *     listed in `allowValues`.
 *
 * Because those exceptions are pattern-based, a lowercase enum that merely looks
 * ISO-like (any 2-3 letter token) is not flagged: the proxy trades a few misses
 * for far fewer false positives. Non-string enum members are ignored.
 *
 * §9.2 exempts "values registered in an IANA registry", which no document linter
 * can decide: registry membership is not visible in the spec. The literal list
 * below covers the JOSE/COSE names the guide names and the neighbours an API is
 * likely to declare beside them; a registered value outside it is a miss, and
 * the fix is to add it here rather than to re-case the value.
 *
 * §12.7 sort keys and §12.10 field-selection names are property names, so they
 * keep property-name casing. The exemption is limited to enum nodes proven to
 * sit in a `sort` or `fields` query parameter or request body. Child
 * state/category fields are not masked merely because an enclosing property is
 * named `fields`.
 *
 * An enum under `not` lists excluded values, not a vocabulary, so `not`
 * subtrees are skipped. Conditional predicates and proven narrowings of
 * open fields do not introduce vocabularies. Path-only identifiers are skipped.
 *
 * `given` should select a schema (e.g. `$.components.schemas[*]`). Cycle-safe.
 *
 * options:
 *   pattern      {string} regex an enum value MUST match (default SCREAMING_SNAKE).
 *   allowPattern {string} regex of always-allowed values (default ISO-ish codes).
 *   allowValues  {string[]} literal always-allowed values (default: the
 *                           JOSE/COSE values below).
 *
 * @param {unknown} targetVal - a JSON Schema.
 * @param {object} [options]
 * @param {{path?: (string|number)[]}} [context]
 * @returns {{message:string, path:(string|number)[]}[]|undefined}
 */
const SCREAMING = /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)*$/;
// Three shapes §9.2 carves out and that are distinguishable from a mis-cased
// state name: BCP 47 language tags (§10.5), reverse-DNS identifiers built to a
// shape this guide defines (problem types §11.2, event types §16.2), and IANA
// media types.
const DEFAULT_ALLOW_PATTERN =
  '^([a-z]{2,3}([-_][A-Za-z0-9]{2,8})*|[a-z][a-zA-Z0-9]*(\\.[a-zA-Z0-9-]+)+|[a-z]+/[a-zA-Z0-9][a-zA-Z0-9!#$&^_.+-]*)$';
const DEFAULT_ALLOW_VALUES = [
  // JOSE/COSE algorithm and curve names (§9.2) that are not already
  // SCREAMING_SNAKE_CASE. The all-caps ones (ES256, RS256, HS256, A128GCM …)
  // satisfy the default pattern and need no entry.
  'EdDSA',
  'Ed25519',
  'Ed448',
  'X25519',
  'X448',
  'P-256',
  'P-384',
  'P-521',
  'secp256k1',
  'ECDH-ES',
];

export default function s09EnumCasing(targetVal, options, context) {
  if (!isObject(targetVal)) return;
  const opts = isObject(options) ? options : {};
  const pattern = (opts.pattern && toRegExp(opts.pattern)) || SCREAMING;
  const allowRe =
    opts.allowPattern !== undefined ? toRegExp(opts.allowPattern) : toRegExp(DEFAULT_ALLOW_PATTERN);
  const allowValues = new Set(
    (Array.isArray(opts.allowValues) ? opts.allowValues : DEFAULT_ALLOW_VALUES).map(String),
  );
  const base = context && Array.isArray(context.path) ? context.path : [];
  const results = [];

  walkSchema(targetVal, (node, path) => {
    const key = Array.isArray(node.enum) ? 'enum' : 'x-extensible-enum';
    if (!Array.isArray(node[key])) return;
    if (opts.reusableAdviceOnly && !isReusableSchema(context, [...base, ...path])) return;
    if (isPathOnlyEnum(context, node)) return;
    if (isSelectorEnum(context, node)) return;
    node[key].forEach((value, i) => {
      if (typeof value !== 'string' || value.length === 0) return;
      if (pattern.test(value)) return;
      if (allowValues.has(value)) return;
      if (allowRe && allowRe.test(value)) return;
      results.push({
        message: `enum value "${value}" should use SCREAMING_SNAKE_CASE (e.g. ACTIVE, PENDING_REVIEW)`,
        path: [...base, ...path, key, i],
      });
    });
  }, ENUM_WALK);

  return results.length ? results : undefined;
}
