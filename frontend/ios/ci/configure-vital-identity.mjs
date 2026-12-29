// Personal VITAL archive identity. Run after the existing extension/watch target generators.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, extname, basename } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../App', import.meta.url))
const id = 'com.kumarpint00.vital.personal'
function visit(dir) {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, item.name)
    if (item.isDirectory()) {
      if (!['Pods', 'build', 'public', 'Assets.xcassets', '.git'].includes(item.name)) visit(path)
      continue
    }
    if (!['.swift', '.plist', '.entitlements', '.pbxproj', '.xcconfig', '.strings'].includes(extname(path))) continue
    const before = readFileSync(path, 'utf8')
    let after = before.replace(/\bch\.opengym\.app\b/g, id)
    if (basename(path) === 'Info.plist') after = after.replace(/(<key>CFBundleDisplayName<\/key>\s*<string>)openGym(<\/string>)/g, '$1VITAL$2')
    if (basename(path) === 'InfoPlist.strings') after = after.replace(/(CFBundleDisplayName\s*=\s*")openGym(")/g, '$1VITAL$2')
    if (after !== before) writeFileSync(path, after)
  }
}
visit(root)
const project = readFileSync(join(root, 'App.xcodeproj/project.pbxproj'), 'utf8')
if (!project.includes('PRODUCT_BUNDLE_IDENTIFIER = ' + id + ';') || !project.includes(id + '.widgets')) throw Error('VITAL app/extension identity missing')
const app = readFileSync(join(root, 'App/App.entitlements'), 'utf8')
const ext = readFileSync(join(root, 'OpenGymWidgets/OpenGymWidgets.entitlements'), 'utf8')
if (![app, ext].every(s => s.includes('group.' + id))) throw Error('VITAL App Group must match')
console.log('VITAL archive identity: ' + id + ' + .widgets; matching App Group')
