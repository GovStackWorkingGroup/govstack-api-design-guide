import { isObject } from './lib/util.js';
import { HTTP_METHODS } from './lib/httpOperations.js';
import localisationHeaders, { acceptsLanguage } from './s19-localisationHeaders.js';

/** Check inherited Accept-Language once per operation without its own declaration. */
export default function headerEcho(pathItem, options, context) {
  if (!isObject(pathItem) || !acceptsLanguage(pathItem.parameters)) return;
  const results = [];
  for (const method of HTTP_METHODS) {
    const operation = pathItem[method];
    if (!isObject(operation) || acceptsLanguage(operation.parameters)) continue;
    const findings = localisationHeaders(
      { parameters: pathItem.parameters, responses: operation.responses },
      { surface: 'openapi' },
    );
    for (const finding of findings ?? []) {
      results.push({ ...finding, path: [...(context?.path ?? []), method] });
    }
  }
  return results.length ? results : undefined;
}
