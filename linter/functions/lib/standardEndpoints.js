/**
 * The guide §5.10 closed set of standard endpoints: paths whose location or
 * spelling is fixed by something other than this guide, and which are
 * therefore exempt from §5.1 (version prefix), §5.2 (plural nouns), §5.3
 * (kebab-case segments), and the §12 collection rules.
 *
 * Kept in one place because four rulesets need the same answer; changing the
 * set means changing guide §5.10 first.
 */

// Exact path keys: optional operational endpoints and the conventional runtime
// specification-discovery endpoints of a surface with no version prefix.
const EXACT = new Set(['/health', '/ready', '/openapi.json', '/asyncapi.json']);

// The runtime specification-discovery endpoints of a versioned surface sit
// directly under its version prefix, so each major version serves its own
// document.
const VERSIONED_DISCOVERY = /^\/v\d+\/(?:openapi|asyncapi)\.json$/;

// RFC 8615 roots every well-known URI at this exact prefix, so a well-known
// path cannot be moved under /v{N}/ without ceasing to be one.
const WELL_KNOWN_PREFIX = '/.well-known/';

/**
 * @param {unknown} pathKey - an OpenAPI `paths` key.
 * @returns {boolean} true when the path is in the guide §5.10 set.
 */
export function isStandardUnversionedPath(pathKey) {
  if (typeof pathKey !== 'string') return false;
  return EXACT.has(pathKey) || VERSIONED_DISCOVERY.test(pathKey) || pathKey.startsWith(WELL_KNOWN_PREFIX);
}
