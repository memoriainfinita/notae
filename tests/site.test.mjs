// The landing page and the playground in a browser. They load UMT from its CDN, so it needs network.
// Playwright is not a dependency of the project:
//   PLAYWRIGHT=file:///path/to/playwright/index.mjs node --test tests/site.test.mjs     # Firefox
//   BROWSER=chrome PLAYWRIGHT=... node --test tests/site.test.mjs
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'

const pw = await import(process.env.PLAYWRIGHT ?? '@playwright/test')
const chrome = process.env.BROWSER === 'chrome'
let browser
before(async () => { browser = chrome ? await pw.chromium.launch({ channel: 'chrome' }) : await pw.firefox.launch() })
after(() => browser.close())

async function open(t, file, viewport = { width: 1440, height: 900 }) {
  const page = await browser.newPage({ viewport })
  t.after(() => page.close())
  page.problems = []
  page.on('pageerror', e => page.problems.push(e.message))
  page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/preload|deprecat/i.test(m.text())) page.problems.push(m.text()) })
  await page.goto(new URL(`../docs/${file}`, import.meta.url).href)
  await page.waitForFunction(() => window.UMT && window.Notae && document.querySelector('svg'))
  return page
}
// Counts what a diagram shows, and whether any of it is outside its frame
const read = (page, selector = '#diagram svg') => page.locator(selector).evaluate(svg => {
  const box = svg.getBoundingClientRect()
  const loose = [...svg.querySelectorAll('circle, text')].filter(e => {
    const b = e.getBoundingClientRect()
    return e.textContent !== '' && b.width && (b.left < box.left - 1 || b.right > box.right + 1 || b.top < box.top - 1 || b.bottom > box.bottom + 1)
  })
  const circles = [...svg.querySelectorAll('circle')]
  return {
    dots: circles.filter(c => c.getAttribute('fill') !== 'none').length,
    rings: circles.filter(c => c.getAttribute('fill') === 'none').length,
    texts: [...svg.querySelectorAll('text')].map(e => e.textContent),
    loose: loose.map(e => e.textContent || e.tagName),
  }
})
const type = (page, symbol) => page.fill('#symbol-input', symbol)
const code = async page => {
  const text = await page.locator('#code').textContent()
  return JSON.parse(text.slice(text.indexOf('{'), text.indexOf('\n}') + 2))
}

for (const file of ['index.html', 'playground.html']) {
  test(`${file} fits a phone and has no errors`, async t => {
    for (const width of [360, 768, 1440]) {
      const page = await open(t, file, { width, height: 800 })
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
      assert.deepEqual(page.problems, [])
    }
  })
}

test('landing: every example is whole', async t => {
  const page = await open(t, 'index.html')
  const cells = page.locator('.diagram-cell svg')
  assert.equal(await cells.count(), 16)
  for (let i = 0; i < 16; i++) {
    const { loose } = await read(page, `.diagram-cell svg >> nth=${i}`)
    assert.deepEqual(loose, [], `example ${i}`)
  }
})

test('landing: a scale is a scale, with its open strings', async t => {
  const page = await open(t, 'index.html')
  await page.fill('#demo-input', 'C major')
  await page.waitForFunction(() => document.querySelector('#demo-diagram svg')?.getAttribute('aria-label') === 'C major')
  const { dots, rings, loose } = await read(page, '#demo-diagram svg')
  assert.equal(rings, 6)
  assert.ok(dots > 30, `${dots} dots`)
  assert.deepEqual(loose, [])
})

test('playground: C major is the scale, Cmaj7 the chord', async t => {
  const page = await open(t, 'playground.html')
  await type(page, 'C major')
  assert.ok(Array.isArray((await code(page)).frets[0]))
  await type(page, 'Cmaj7')
  assert.ok(!Array.isArray((await code(page)).frets[0]))
})

test('playground: every example, renderer and tuning is drawn whole', async t => {
  const page = await open(t, 'playground.html')
  const symbols = await page.locator('.example-chip[data-symbol]').evaluateAll(els => els.map(e => e.dataset.symbol))
  for (const renderer of ['fretboard', 'piano', 'bowed']) {
    await page.selectOption('#renderer-select', renderer)
    const tunings = renderer === 'piano' ? [null] : await page.locator('#tuning-select option').evaluateAll(els => els.map(e => e.value))
    for (const tuning of tunings) {
      if (tuning) await page.selectOption('#tuning-select', tuning)
      for (const symbol of symbols) {
        await type(page, symbol)
        const where = `${symbol}, ${renderer}, ${tuning}`
        if (await page.locator('#error').isVisible()) { assert.match(await page.locator('#error').textContent(), /No chord shapes/, where); continue }
        const { dots, rings, loose } = await read(page)
        const data = await code(page)
        assert.deepEqual(loose, [], where)
        if (renderer === 'piano') { assert.equal(dots, data.keys.length, where); continue }
        const played = (data.frets ?? data.strings).flat().filter(f => f !== null && f >= 0)
        const above = data.stringOffset ? [data.frets[0]].flat().filter(f => f >= 0 && f <= 5).length : 0
        assert.equal(dots, played.filter(f => f > 0).length - above, where)
        if (!data.stringOffset) assert.equal(rings, played.filter(f => f === 0).length, where)
      }
    }
  }
  assert.deepEqual(page.problems, [])
})

test('playground: bowed chords are drawn in every position', async t => {
  const page = await open(t, 'playground.html')
  await page.selectOption('#renderer-select', 'bowed')
  for (const position of ['1', '5', '9', '12']) {
    await page.fill('#chord-position', position)
    const { strings } = await code(page)
    assert.equal((await read(page)).dots, strings.filter(s => s > 0).length, `position ${position}`)
  }
})

test('playground: the banjo drone counts from its peg', async t => {
  const page = await open(t, 'playground.html')
  await page.selectOption('#tuning-select', 'banjo')
  await type(page, 'D dorian')
  const { frets, stringOffset } = await code(page)
  assert.deepEqual(stringOffset, [5, 0, 0, 0, 0])
  assert.deepEqual(frets[0].slice(0, 3), [5, 7, 9])      // G, A, B
  await type(page, 'G')
  assert.ok([5, -1].includes((await code(page)).frets[0]))
})

test('playground: a chosen colour wins over the dark theme', async t => {
  const page = await open(t, 'playground.html')
  await page.click('#theme-toggle')
  const name = page.locator('#diagram text').first()
  assert.equal(await name.getAttribute('fill'), '#e0e0e0')
  await page.click('.tweaks-tab[data-tab=colors]')
  await page.fill('#chordNameColor', '#ff0000')
  await page.locator('#chordNameColor').dispatchEvent('change')
  assert.equal(await name.getAttribute('fill'), '#ff0000')
})

test('playground: a wrong custom tuning says so', async t => {
  const page = await open(t, 'playground.html')
  await page.selectOption('#tuning-select', 'custom')
  await page.fill('#custom-tuning-input', 'E2 H9 A')
  assert.match(await page.locator('#custom-tuning-error').textContent(), /H9, A/)
  await page.fill('#custom-tuning-input', 'G3 D4')
  assert.equal(await page.locator('#custom-tuning-error').isVisible(), false)
  assert.equal(await page.locator('.string-pin').count(), 2)
})

test('playground: frets on demand or fixed, and open notes off', async t => {
  const page = await open(t, 'playground.html')
  await type(page, 'D dorian')
  const all = (await read(page)).dots
  await page.click('.tweaks-tab[data-tab=fretboard]')
  await page.fill('#numFrets-num', '5')
  await page.locator('#numFrets-num').dispatchEvent('change')
  assert.ok((await read(page)).dots < all)
  await page.click('.tweaks-tab[data-tab=general]')
  await page.uncheck('#showOpenNotes')
  assert.equal((await read(page)).rings, 0)
})

test('playground: the keys can be lit whole', async t => {
  const page = await open(t, 'playground.html')
  await page.selectOption('#renderer-select', 'piano')
  await page.click('.tweaks-tab[data-tab=piano]')
  await page.selectOption('#pianoHighlight', 'key')
  assert.equal((await read(page)).dots, 0)
  assert.equal(await page.locator('#diagram rect[data-note][fill="#5aaa5a"]').count(), 4)
  assert.match(await page.locator('#code').textContent(), /"pianoHighlight": "key"/)
})

test('playground: every control has a name', async t => {
  const page = await open(t, 'playground.html')
  const nameless = await page.evaluate(() => [...document.querySelectorAll('input, select, button')]
    .filter(e => !(e.labels?.length || e.getAttribute('aria-label') || (e.tagName === 'BUTTON' && /\w/.test(e.textContent)))).map(e => e.id || e.outerHTML))
  assert.deepEqual(nameless, [])
})
