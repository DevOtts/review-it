// OKF v0.3 frontmatter for the Markdown files review-it generates (one-home CONTRACT section 7).
// Authored by DevOtts (https://github.com/DevOtts). Zero dependencies.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PLUGIN_JSON = fileURLToPath(new URL('../.claude-plugin/plugin.json', import.meta.url));
export const pluginVersion = () => { try { return JSON.parse(readFileSync(PLUGIN_JSON, 'utf8')).version; } catch { return '0.0.0'; } };

const q = (s) => JSON.stringify(String(s));

// frontmatter({ type, title, description, tags, at, run, extra }) -> string ending in a blank line.
// `extra` keys must be family keys (x-review-it-*); anything else is refused so a report never carries a
// key OKF does not know.
export function frontmatter({ type, title, description, tags = [], at = new Date().toISOString(), run, extra = {} }) {
  if (!type || !title) throw new Error('okf: type and title are required');
  const lines = ['---', `type: ${q(type)}`, `title: ${q(title)}`, `description: ${q(description || title)}`,
    `tags: [${tags.map(q).join(', ')}]`, `generated: { by: ${q('review-it/' + pluginVersion())}, at: ${q(at)} }`];
  if (run) lines.push(`x-do-it-run: ${q(run)}`);
  for (const [k, v] of Object.entries(extra)) {
    if (!/^x-review-it-[a-z0-9-]+$/.test(k)) throw new Error(`okf: family key must be x-review-it-<name>, got ${k}`);
    lines.push(`${k}: ${q(v)}`);
  }
  lines.push('---', '');
  return lines.join('\n') + '\n';
}
