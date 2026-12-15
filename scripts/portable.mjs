// Create a single offline page from the static site. Run with Node.js, no npm dependencies.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const dist = new URL('dist/', root)
const text = path => readFileSync(new URL(path, dist), 'utf8').replaceAll('\r\n', '\n')
const data = (type, bytes) => 'data:' + type + ';base64,' + bytes.toString('base64')

// Preserve native module semantics. Modules loaded from data URLs have no
// parent directory, so use named imports and one shared URL per module.
const imports = Object.create(null)
function include(file) {
  const name = 'tcs/' + file
  if (name in imports) return name
  imports[name] = null
  const source = text(file)
  const localImports = /^(import\s+(?:\*\s+as\s+\w+|\{[^}]*\})\s+from\s+)(['"])\.\/([\w.-]+\.js)\2/gm
  if (/^\s*import\b/m.test(source.replace(localImports, ''))) {
    throw new Error('Unsupported import in ' + file)
  }
  const src = source.replace(localImports, (_, prefix, quote, dependency) =>
    prefix + quote + include(dependency) + quote
  )
  imports[name] = data('text/javascript', Buffer.from(src))
  return name
}
const entry = include('app.js')

const css = text('style.css').replace(/url\(([^)]+)\)/g, (_, url) => {
  if (!/^fonts\/[\w.-]+\.ttf$/.test(url)) throw new Error('Unexpected CSS asset ' + url)
  return 'url(' + data('font/ttf', readFileSync(new URL(url, dist))) + ')'
})

const icon = new URL('desktop/icon.png', root)
const iconURL = existsSync(icon) ? data('image/png', readFileSync(icon)) : 'data:,'
const licenses = ['THREE-LICENSE.txt', 'fonts/OFL.txt'].map(text).join('\n\n')
const policy = "default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline'; font-src data:; img-src data:; base-uri 'none'; form-action 'none'"
const html = text('index.html')
  .replace('<meta charset="utf-8">', match => match + '\n<meta http-equiv="Content-Security-Policy" content="' + policy + '">')
  .replace('href="data:,"', () => 'href="' + iconURL + '"')
  .replace(/<link rel="preload" [^>]*as="font"[^>]*>\s*/g, '')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>\n' + css + '\n</style>')
  .replace('<script type="module" src="app.js"></script>', () => [
    '<script type="text/plain" id="third-party-licenses">\n' + licenses + '\n</script>',
    '<script type="importmap">' + JSON.stringify({ imports }) + '</script>',
    '<script type="module">import "' + entry + '"</script>',
  ].join('\n'))

if (!html.includes('type="importmap"') || /\b(?:src|href)="(?!data:)/i.test(html)) {
  throw new Error('An external dependency remains. Check the source HTML.')
}
mkdirSync(new URL('build/', root), { recursive: true })
writeFileSync(new URL('build/TCS-Explorer.html', root), html)
console.log('Built build/TCS-Explorer.html (' + Object.keys(imports).length + ' modules, ' + Buffer.byteLength(html) + ' bytes)')
