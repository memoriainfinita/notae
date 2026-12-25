// The README's pictures, from the examples of docs/index.html. Run by hand when they change:
//   PLAYWRIGHT=file:///path/to/playwright/index.mjs node scripts/screenshots.mjs
const { firefox } = await import(process.env.PLAYWRIGHT ?? '@playwright/test')

const out = name => `docs/notae-${name}.png`
const browser = await firefox.launch()
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 })
const page = await context.newPage()
await page.goto(new URL('../docs/index.html', import.meta.url).href)
await page.waitForFunction(() => document.querySelectorAll('.diagram-cell svg').length === 16)
await page.addStyleTag({ content: 'header { display: none } .showcase-group { padding: 12px 40px; margin: 0; background: var(--bg-alt) }' })
await page.locator('#showcase').screenshot({ path: out('demo') })
for (const [i, name] of ['fretboard', 'piano', 'bowed', 'hexgrid'].entries()) {
  await page.locator('.showcase-group').nth(i).screenshot({ path: out(name) })
}
await browser.close()
