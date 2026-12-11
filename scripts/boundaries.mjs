import { parseSync } from 'oxc-parser'
import { globSync, readFileSync } from 'node:fs'
import { resolve, relative, dirname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export function inspect(file, source, declared) {
  const [root, name] = file.replaceAll('\\', '/').split('/')
  const pure = name === 'core' || name.endsWith('-engine')
  const allowed = name === 'server' ? /^(core|contracts|database|compatibility|provider-gateway|(chat|world|memory|prompt|character|lore)-engine)$/
    : ['web','desktop'].includes(name) ? /^contracts$/ : ['contracts','core'].includes(name) ? /^$/ : /^core$/
  const ast = parseSync(file, source)
  if (ast.errors.length) throw Error(file + ' parse failure')
  function check(spec) {
    const deny = () => { throw Error(file + ' forbidden import ' + spec) }
    if (typeof spec !== 'string') deny()
    if (spec.startsWith('.')) {
      const target = relative(resolve(root, name, 'src'), resolve(dirname(file), spec))
      if (target.split(sep).includes('..') || target.includes('node_modules')) deny()
    } else if (spec.startsWith('@tavern/')) {
      if (name==='contracts'&&['@tavern/core/omp','@tavern/core/models'].includes(spec)&&Object.hasOwn(declared,'@tavern/core')) return
      if (name==='web'&&spec==='@tavern/contracts/omp'&&Object.hasOwn(declared,'@tavern/contracts')) return
      if (!allowed.test(spec.slice(8)) || !Object.hasOwn(declared, spec)) deny()
    } else if (!(spec.startsWith('node:') && ['database','provider-gateway','server'].includes(name)) &&
      (pure || !Object.hasOwn(declared, spec === 'react-dom/client' ? 'react-dom' : spec))) deny()
  }
  function visit(node) {
    if (!node || typeof node !== 'object') return
    if (node.type === 'ImportDeclaration' || node.type === 'ImportExpression' ||
       (node.type?.startsWith('Export') && node.source)) check(node.source?.value)
    if (node.type === 'TSImportType') check(node.argument?.literal?.value ?? node.source?.value)
    if (node.type === 'CallExpression' && node.callee.name === 'require') throw Error(file + ' require')
    if (pure && node.type === 'Identifier' && ['window','document','process','fetch','Date','globalThis','setTimeout','random','performance','crypto'].includes(node.name)) throw Error(file + ' ambient dependency ' + node.name)
    Object.values(node).forEach(visit)
  }
  visit(ast.program)
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const file of globSync('{apps,packages}/*/src/**/*.{ts,tsx,js,mjs}')) {
    const base = file.split(/[\\/]/).slice(0,2).join('/')
    const deps = JSON.parse(readFileSync(base + '/package.json','utf8')).dependencies
    inspect(file, readFileSync(file,'utf8'), deps)
  }
  console.log('Package boundaries checked')
}
