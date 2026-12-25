// Run from the extracted project with Node.js 20+. No third-party test runner.
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, relative } from 'node:path'
import { Script } from 'node:vm'
import assert from 'node:assert/strict'
const root = fileURLToPath(new URL('../', import.meta.url))
const read = (name) => readFileSync(join(root, name), 'utf8')
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (['.git', 'node_modules', '.DS_Store'].includes(e.name)) return []
    const f = join(dir, e.name)
    assert.ok(!e.isSymbolicLink(), 'Unexpected link')
    return e.isDirectory() ? walk(f) : [relative(root, f).replaceAll('\\', '/')]
  })
const files = walk(root)
const html = read('index.html')
const scripts = [...html.matchAll(/<script defer src="([^"]+)"/g)].map((x) => x[1])
const sheets = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((x) => x[1])
const expected = new Set([
  ...scripts,
  ...sheets,
  'index.html',
  '.gitignore',
  'README.md',
  'vendor/lucide-LICENSE.txt',
  'tests/check.mjs',
  'LICENSE',
  'CONTRIBUTING.md',
  'SECURITY.md',
  'CHANGELOG.md',
])
for (const name of files) {
  assert.ok(expected.has(name), 'Unexpected file in release directory. Review files before distribution.')
  if (name === 'tests/check.mjs') continue
  const text = read(name)
  assert.ok(
    !/(?:file:\/\/|\/Users\/|[A-Z]:\\Users\\|\/home\/[^ ]+\/|data:image\/\w+;base64,[A-Za-z0-9+/]{80}|-----BEGIN [A-Z ]*PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{30,})/i.test(
      text,
    ),
    'Review possible private data in ' + name,
  )
}
assert.ok(html.includes("connect-src 'none'") && html.includes("script-src 'self'"))
assert.ok(scripts.length > 5 && sheets.length > 0)
for (const s of [...scripts, ...sheets])
  assert.ok(/^(src|vendor|styles)\/[\w.-]+$/.test(s) && read(s).length > 10)
const combined = scripts.map(read).join('\n;\n')
new Script(combined)
assert.ok(!/\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon)\s*\(/.test(combined))
assert.match(read('vendor/lucide-LICENSE.txt'), /Lucide/i)
assert.match(read('src/setup.js'), /records\s*=\s*new Map\(\)/)
assert.match(read('src/data.js'), /indexedDB\.open\(/)
console.log('PASS static resources, script syntax, empty initial gallery and release file checks')
