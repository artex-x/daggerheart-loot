// The rules of the bundle budget, pure: bundle-budget.mjs reads the build and prints.

/**
 * Returns the bytes a first visit loads: the `.js` and `.css` files under `/assets/` that
 * the built document names, each once. `sizes` maps a path under the build
 * (`assets/index-1.js`) to its gzip size.
 */
export function firstLoadOf(html, sizes) {
  const names = new Set(
    [...html.matchAll(/\b(?:src|href)="\/(assets\/[^"?#]+\.(?:js|css))"/g)].map((m) => m[1])
  );
  if (![...names].some((name) => name.endsWith('.js')))
    throw new Error('The document names no script under /assets/. Build the app first');
  let sum = 0;
  for (const name of names) {
    const size = sizes.get(name);
    if (size === undefined)
      throw new Error(`The document names ${name}, and the build does not have it`);
    sum += size;
  }
  return sum;
}

const LINES = [
  ['first', 'first load'],
  ['total', 'total'],
  ['data', 'data.js']
];

/**
 * Compares the three sizes in bytes with their limits in kB. Returns the `lines` to print
 * and the `failures`, one for each limit passed. Throws on a size the build does not have.
 */
export function verdict(sizes, limits) {
  const lines = [];
  const failures = [];
  for (const [key, name] of LINES) {
    if (sizes[key] === undefined)
      throw new Error(`The build has no ${name}. Build the app first`);
    const kb = sizes[key] / 1024;
    lines.push(`${kb.toFixed(1).padStart(7)} kB of ${String(limits[key])}  ${name}`);
    if (kb > limits[key])
      failures.push(
        `${name}: budget of ${String(limits[key])} kB exceeded by ${(kb - limits[key]).toFixed(1)} kB`
      );
  }
  return { lines, failures };
}
