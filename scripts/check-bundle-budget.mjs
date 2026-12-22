/* global process, console */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const dist = 'dist'
const assetsDir = join(dist, 'assets')
const budgetKb = Number(process.env.BUNDLE_BUDGET_KB ?? 150)

const html = readFileSync(join(dist, 'index.html'), 'utf8')
const entryMatch = html.match(/src="\/assets\/(index-[^"]+\.js)"/)

if (!entryMatch) {
  console.error('Could not find the entry script in dist/index.html')
  process.exit(1)
}

const customerChunk = readdirSync(assetsDir).find((file) => /^customer-.*\.js$/.test(file))

if (!customerChunk) {
  console.error('Could not find the customer area chunk in dist/assets')
  process.exit(1)
}

function staticImports(file) {
  const code = readFileSync(join(assetsDir, file), 'utf8')
  return [...code.matchAll(/from"\.\/([^"]+\.js)"/g)].map((match) => match[1])
}

function closure(roots) {
  const seen = new Set()
  const stack = [...roots]

  while (stack.length > 0) {
    const file = stack.pop()

    if (!file || seen.has(file) || !existsSync(join(assetsDir, file))) {
      continue
    }

    seen.add(file)
    stack.push(...staticImports(file))
  }

  return seen
}

// Initial search route = app entry + the lazy customer area chunk (the default route).
const initialChunks = [...closure([entryMatch[1], customerChunk])]
let totalBytes = 0
const rows = initialChunks.map((file) => {
  const gzipBytes = gzipSync(readFileSync(join(assetsDir, file))).length
  totalBytes += gzipBytes
  return { file, kb: gzipBytes / 1024 }
})

for (const row of rows) {
  console.log(`${row.kb.toFixed(2).padStart(7)} KB gzip  ${row.file}`)
}

const totalKb = totalBytes / 1024
console.log(`Initial search route JS: ${totalKb.toFixed(2)} KB gzip (budget ${budgetKb} KB)`)

if (totalKb > budgetKb) {
  console.error(`Bundle budget exceeded by ${(totalKb - budgetKb).toFixed(2)} KB gzip.`)
  process.exit(1)
}
