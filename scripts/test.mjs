import './portable.mjs'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { coldPlate,platePoints } from '../dist/coldplate.js'
import { guides } from '../dist/guides.js'
import { innerPoints } from '../dist/points.js'

const root = new URL('../',import.meta.url)
const read = file => readFileSync(new URL(file,root))
const html = read('build/TCS-Explorer.html').toString()
const files = readdirSync(new URL('dist/',root)).filter(p=>p.endsWith('.js')).sort()
const imports = JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports
assert.deepEqual(Object.keys(imports).map(key=>key.slice(4)).sort(), files)
assert(html.includes('<script type="module">import "tcs/app.js"</script>'))
for (const file of files) {
  const source = read('dist/'+file).toString().replaceAll('\r\n','\n')
  const [type,data] = imports['tcs/'+file].split(',')
  assert.equal(type, 'data:text/javascript;base64')
  const offline = Buffer.from(data,'base64').toString()
  assert.equal(offline.replaceAll('tcs/','./'),source,file+' in the offline page must match the source')
  const parsed = spawnSync(process.execPath,['--input-type=module','--check'],{input:offline})
  assert.equal(parsed.status,0,parsed.stderr?.toString())
}
for(const name of readdirSync(new URL('dist/fonts/',root)).filter(f=>f.endsWith('.ttf')))
  assert(html.includes('data:font/ttf;base64,'+read('dist/fonts/'+name).toString('base64')))
for(const name of ['dist/THREE-LICENSE.txt','dist/fonts/OFL.txt'])
  assert(html.includes(read(name).toString().replaceAll('\r\n','\n')))
for(const [kind,guide] of Object.entries(guides))
  assert.deepEqual(Object.keys(guide.parts).sort(),Object.keys(innerPoints[kind]).sort(),kind)
assert.deepEqual(Object.keys(platePoints).sort(),Object.keys(guides.plate.parts).sort())
assert.equal(typeof coldPlate,'function')
assert(!/\b(?:src|href)="(?!data:)/i.test(html))
console.log('All modules, offline assets, notices and cutaway markers passed.')
import './commissioning-test.mjs'
