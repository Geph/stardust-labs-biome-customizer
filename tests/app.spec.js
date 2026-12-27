import { test, expect } from '@playwright/test'
import { readFileSync, existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { catalogFor, releaseFor, versions, projects, keyFor } from '../src/library.js'
import { unzipSync, strFromU8, strToU8, zipSync } from 'fflate'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const click = (page, name) => button(page, name).click()

async function checkDownload(page, format, selection) {
  await click(page, 'Export datapack')
  await page.getByLabel('Datapack name').fill('My World')
  const waiting = page.waitForEvent('download')
  await click(page, 'Download datapack')
  const download = await waiting
  const zip = unzipSync(readFileSync(await download.path()))
  expect(Object.keys(zip).some((p) => /\.(webp|png|jpg)$/i.test(p))).toBe(false)
  const json = (path) => JSON.parse(strFromU8(zip[path]))
  expect(json('pack.mcmeta').pack.min_format).toBe(format)
  const dimension = json('data/minecraft/dimension/overworld.json')
  expect([...new Set(dimension.generator.biome_source.biomes.map((b) => b.biome))].sort()).toEqual(
    selection.sort(),
  )
  await page.getByText('Inspect overworld.json').click()
  const data = page.getByLabel('Overworld JSON', { exact: true })
  await expect(data).not.toHaveValue('')
  expect(JSON.parse(await data.inputValue())).toEqual(dimension)
  const jsonWaiting = page.waitForEvent('download')
  await click(page, 'Download JSON')
  const raw = await jsonWaiting
  expect(raw.suggestedFilename()).toBe('overworld.json')
  expect(JSON.parse(readFileSync(await raw.path(), 'utf-8'))).toEqual(dimension)
  await click(page, 'Close')
}

// Clean checkouts can exercise the UI without fetching upstream packs.
function testArchive(version, project) {
  const key = keyFor(version, project)
  const file = '.local/' + key + '.zip'
  if (existsSync(file)) return readFileSync(file)
  const info = releaseFor(version, project)
  const format = versions[version].game === '26.4' ? 129 : 121
  const json = (value) => strToU8(JSON.stringify(value))
  const biomes = catalogFor(version, project).map((b) => ({
    biome: b.id,
    parameters: { temperature: 0, humidity: 0, continentalness: 0, erosion: 0, weirdness: 0, depth: 0, offset: 0 },
  }))
  return Buffer.from(
    zipSync({
      'pack.mcmeta': json({ pack: { id: project, min_format: format, max_format: format } }),
      [info.path]: json({
        type: info.type || 'minecraft:overworld',
        generator: {
          type: 'minecraft:noise',
          settings: info.settings || 'minecraft:overworld',
          biome_source: { type: 'minecraft:multi_noise', biomes },
        },
      }),
    }),
  )
}
test.beforeEach(async ({ page }) => {
  await page.route('https://**/*', (route) =>
    route.request().resourceType() === 'image' ? route.abort() : route.continue(),
  )
  for (const v of Object.keys(versions))
    for (const p of Object.keys(projects)) {
      const key = keyFor(v, p)
      if (!existsSync('.local/' + key + '.zip'))
        await page.route('**/packs/' + key + '.zip', (route) =>
          route.fulfill({ contentType: 'application/zip', body: testArchive(v, p) }),
        )
    }
  page.on('pageerror', (e) => {
    throw e
  })
  await page.goto('/')
  await expect(page.locator('.cards article')).toHaveCount(130)
})

test('export just one biome, switch releases, and restore a selection', async ({ page }) => {
  await click(page, 'Clear all')
  await expect(button(page, 'Export datapack')).toBeDisabled()
  await click(page, 'Alpine Highlands')
  await checkDownload(page, 129, ['terralith:alpine_highlands'])
  await click(page, 'Minecraft 26.4')
  await page.getByRole('button', { name: /Java 26.3/ }).click()
  await expect(page.locator('.cards article')).toHaveCount(146)
  await click(page, 'Clear all')
  await page.getByLabel('Search biomes').fill('Lavender')
  await click(page, 'Select all 2')
  await checkDownload(page, 121, ['terralith:lavender_valley', 'terralith:lavender_forest'])
  await page.reload()
  await expect(page.locator('.selected-row')).toHaveCount(2)
  await click(page, 'Minecraft 26.3')
  await page.getByRole('button', { name: /Java 26.4/ }).click()
  await expect(page.locator('.selected-row')).toHaveCount(1)
  await expect(button(page, 'Alpine Highlands').first()).toHaveAttribute('aria-pressed', 'true')
})

test('filter, bulk edit, undo, save, and apply a preset', async ({ page }) => {
  await click(page, 'Clear all')
  await click(page, 'More')
  await click(page.locator('.more'), 'Caves')
  await expect(page.locator('.cards article')).toHaveCount(15)
  await click(page, 'Filters')
  await click(page, 'Minecraft')
  await click(page, 'Done')
  await expect(page.locator('.cards article')).toHaveCount(5)
  await click(page, 'Select all 5')
  await click(page, 'Reset filters')
  await click(page, 'List view')
  await click(page, 'Presets')
  await page.getByLabel('Preset name').fill('Underground')
  await click(page, 'Save')
  await page.getByRole('button', { name: /Canyon country/ }).click()
  await expect(page.locator('.selected-row')).toHaveCount(6)
  await click(page, 'Randomize')
  await click(page, 'Undo')
  await expect(page.locator('.selected-row')).toHaveCount(6)
  await click(page, 'Presets')
  await page.getByRole('button', { name: /Underground 5/ }).click()
  await expect(page.locator('.selected-row')).toHaveCount(5)
  await click(page, 'Remove Deep Dark')
  await expect(page.locator('.selected-row')).toHaveCount(4)
})

test('preview rotation, map, gallery controls, details, and keyboard navigation', async ({ page }) => {
  await page.waitForFunction(() => document.querySelector('canvas')?.width > 300)
  const image = () =>
    page
      .locator('canvas')
      .first()
      .evaluate((c) => c.toDataURL())
  const initial = await image()
  await click(page, 'Rotate left')
  await expect.poll(async () => (await image()) !== initial).toBe(true)
  await click(page, 'Biome map')
  await expect(page.locator('.map-view canvas')).toHaveCSS('opacity', '1')
  await page.locator('.map-view canvas').hover()
  await expect(page.locator('.hover-name')).toBeVisible()
  await click(page, 'Surface')
  await click(page, 'Expand preview')
  await expect(page.locator('dialog canvas')).toHaveCSS('opacity', '1')
  await page.keyboard.press('Escape')
  await page.evaluate(() => window.scrollTo(0, 4300))
  await page.keyboard.press('/')
  await page.keyboard.type('volcanic')
  // The name matches come first, followed by tagged and described landscapes.
  await expect(page.locator('.cards article')).toHaveCount(5)
  await expect(page.locator('.cards article').first()).toContainText('Volcanic')
  await click(page, 'Preview Volcanic Crater')
  await click(page, 'Add to world')
  await expect(button(page, 'Volcanic Crater').first()).toHaveAttribute('aria-pressed', 'true')
})

test('mobile selection, preview, details, and ZIP download', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390)
  await page.getByRole('button', { name: /World preview 5/ }).click()
  await click(page, 'Clear all')
  await click(page, 'Close')
  await click(page, 'Bryce Canyon')
  await page.getByRole('button', { name: /World preview 1/ }).click()
  await click(page, 'Details for Bryce Canyon')
  await expect(page.getByText('terralith:bryce_canyon')).toBeVisible()
  await expect(page.locator('.gallery img')).toHaveAttribute('src', './field/terralith__bryce_canyon.webp')
  await page.locator('.gallery img').evaluate((img) => img.decode())
  await page.keyboard.press('Escape')
  await click(page, 'Close')
  await checkDownload(page, 129, ['terralith:bryce_canyon'])
})

test('survey photos lead all three galleries and use the original capture version', async ({ page }) => {
  for (const [project, name, file] of [
    ['Terralith', 'Alpine Highlands', 'terralith__alpine_highlands'],
    ['Incendium', 'Ash Barrens', 'incendium__ash_barrens'],
    ['Nullscape', 'Crystal Peaks', 'nullscape__crystal_peaks'],
  ]) {
    await click(page, project)
    await click(page, 'Preview ' + name)
    const photo = page.locator('.gallery img')
    await expect(photo).toHaveAttribute('src', './field/' + file + '.webp')
    await photo.evaluate((img) => img.decode())
    await expect(page.locator('.source-line')).toContainText('Minecraft Java 26.4.1 · Seed 321')
    await click(page, 'Next screenshot')
    await expect(page.locator('.source-line a').first()).toHaveAttribute('href', /^https:/)
    await expect(page.locator('.source-line')).not.toContainText('Seed 321')
    await click(page, 'Previous screenshot')
    await expect(photo).toHaveAttribute('src', './field/' + file + '.webp')
    await click(page, 'Close')
  }
  await click(page, 'Terralith')
  await click(page, 'Minecraft 26.4')
  await page.getByRole('button', { name: /Java 26.3/ }).click()
  await click(page, 'Preview Lavender Valley')
  await expect(page.locator('.source-line')).toContainText('Minecraft Java 26.3 · Seed 321')
  await page.locator('.gallery img').evaluate((img) => img.decode())
})

test('a failed survey photo falls back to the alternative image and its own credit', async ({ page }) => {
  await page.route('**/field/terralith__alpine_highlands.webp', (route) => route.abort())
  await page.route('https://static.wikitide.net/**', (route) =>
    route.fulfill({ path: 'docs/field/terralith__alpine_highlands.webp' }),
  )
  await page.reload()
  await click(page, 'Preview Alpine Highlands')
  await expect(page.locator('.source-line a').first()).toHaveAttribute('href', /^https:\/\/stardustlabs\.miraheze\.org\//)
  await page.locator('.gallery img').evaluate((img) => img.decode())
})

test('manual import after failed source download', async ({ page }) => {
  await page.route('**/packs/*.zip', (route) => route.fulfill({ status: 204 }))
  await page.route('https://cdn.modrinth.com/**', (route) => route.abort())
  await page.reload()
  await click(page, 'Export datapack')
  await expect(button(page, 'Download datapack')).toBeDisabled()
  const input = page.locator('input[type=file]')
  await input.setInputFiles({
    name: 'wrong.zip',
    mimeType: 'application/zip',
    buffer: testArchive('2.6.5', 'terralith'),
  })
  await expect(page.getByRole('alert')).toContainText('2.6.5')
  await input.setInputFiles({
    name: 'right.zip',
    mimeType: 'application/zip',
    buffer: testArchive('3.0.0', 'terralith'),
  })
  await expect(button(page, 'Download datapack')).toBeEnabled()
})

test('standalone HTML opens offline and exports both releases', async ({ page, context }) => {
  const path = 'Terralith Customizer.html'
  test.skip(!existsSync(path), 'Run npm run standalone first')
  await context.setOffline(true)
  await page.goto(pathToFileURL(path).href)
  await expect(page.locator('.cards article')).toHaveCount(130)
  await expect(page.locator('.choose img').first()).toHaveAttribute('src', /^blob:/)
  await page.locator('.choose img').first().evaluate((img) => img.decode())
  await click(page, 'Biome map')
  await expect(page.locator('.map-view canvas')).toHaveCSS('opacity', '1')
  await click(page, 'Clear all')
  await click(page, 'Bryce Canyon')
  await checkDownload(page, 129, ['terralith:bryce_canyon'])
  await click(page, 'Minecraft 26.4')
  await page.getByRole('button', { name: /Java 26.3/ }).click()
  await click(page, 'Clear all')
  await click(page, 'Tropical Jungle')
  await checkDownload(page, 121, ['terralith:tropical_jungle'])
})

test('personal screenshot overrides and restores a field photo across reloads', async ({ page }) => {
  await page.getByLabel('Search biomes').fill('tundra')
  await click(page, 'Preview Tundra')
  const photo = page.locator('.gallery img')
  const src = './field/terralith__tundra.webp'
  await expect(photo).toHaveAttribute('src', src)
  await page.getByLabel('Choose screenshot').setInputFiles('docs/field/terralith__alpine_highlands.webp')
  await expect(page.locator('.source-line')).toContainText('Your screenshot')
  await page.reload()
  await page.getByLabel('Search biomes').fill('tundra')
  await click(page, 'Preview Tundra')
  await expect(page.locator('.source-line')).toContainText('Your screenshot')
  await click(page, 'Remove mine')
  await expect(photo).toHaveAttribute('src', src)
  await photo.evaluate((img) => img.decode())
})

test('private build can show both field and optional cached wiki shots offline', async ({ page, context }) => {
  const path = 'Terralith Customizer.html'
  test.skip(!existsSync(path), 'Run npm run standalone first')
  await context.setOffline(true)
  await page.goto(pathToFileURL(path).href)
  test.skip(!existsSync('public/screens'), 'Local gallery required')
  await click(page, 'Preview Alpine Highlands')
  const photo = page.locator('.gallery img')
  await expect.poll(() => photo.evaluate((img) => img.naturalWidth)).toBeGreaterThanOrEqual(640)
  const first = await photo.getAttribute('src')
  await expect(page.locator('.source-line')).toContainText('Minecraft Java 26.4.1')
  await click(page, 'Next screenshot')
  await expect(page.locator('.source-line a').first()).toHaveAttribute(
    'href',
    /^https:\/\/stardustlabs\.miraheze\.org\//,
  )
  await expect(photo).not.toHaveAttribute('src', first)
  await photo.evaluate((img) => img.decode())
  await click(page, 'Previous screenshot')
  await expect(photo).toHaveAttribute('src', first)
})

test('switch dimensions, keep independent choices, combine and retarget an export offline', async ({
  page,
  context,
}) => {
  test.skip(!existsSync('Terralith Customizer.html'), 'Build the personal edition first')
  await context.setOffline(true)
  await page.goto(pathToFileURL('Terralith Customizer.html').href)
  await click(page, 'Clear all')
  await click(page, 'Alpine Highlands')
  await click(page, 'Incendium')
  await expect(page.locator('.cards article')).toHaveCount(13)
  await click(page, 'Clear all')
  await click(page, 'Inverted Forest')
  await click(page, 'Biome map')
  await expect(page.locator('.map-view canvas')).toHaveCSS('opacity', '1')
  await click(page, 'Export datapack')
  async function download() {
    const pending = page.waitForEvent('download')
    await click(page, 'Download datapack')
    const file = await pending
    const files = unzipSync(readFileSync(await file.path()))
    return Object.fromEntries(Object.entries(files).map(([k, v]) => [k, JSON.parse(strFromU8(v))]))
  }
  const alone = await download()
  expect(Object.keys(alone).sort()).toEqual(['data/minecraft/dimension/the_nether.json', 'pack.mcmeta'])
  await click(page, 'Close')
  await click(page, 'Nullscape')
  await expect(page.locator('.cards article')).toHaveCount(7)
  await click(page, 'Clear all')
  await click(page, 'Crystal Peaks')
  await click(page, 'Biome map')
  await click(page, 'Outer islands')
  await expect(button(page, 'Central island')).toBeVisible()
  await expect(page.locator('.map-view canvas')).toHaveCSS('opacity', '1')
  await click(page, 'Export datapack')
  await expect(page.locator('.warning')).toContainText('obsidian pillars')
  await click(page, 'Close')
  await click(page, 'The End')
  await page.reload()
  await expect(page.locator('.selected-row')).toHaveCount(2)
  await click(page, 'Export datapack')
  for (const name of ['Terralith', 'Incendium']) await page.getByRole('checkbox', { name }).check()
  for (const [game, format] of [
    ['26.3', 121],
    ['26.4', 129],
  ]) {
    await page.getByRole('combobox', { name: 'Minecraft Java' }).selectOption({ label: game })
    const files = await download()
    expect(files['pack.mcmeta'].pack.min_format).toBe(format)
    expect(Object.keys(files).length).toBe(5)
    for (const [name, ids] of Object.entries({
      overworld: ['terralith:alpine_highlands'],
      the_end: ['minecraft:the_end', 'nullscape:crystal_peaks'],
      the_nether: ['incendium:inverted_forest'],
    })) {
      const rows = files['data/minecraft/dimension/' + name + '.json'].generator.biome_source.biomes
      expect([...new Set(rows.map((r) => r.biome))].sort()).toEqual(ids)
    }
  }
  await click(page, 'Close')
  await click(page, 'Terralith')
  await click(page, 'Tundra')
  await click(page, 'Export datapack')
  await page.getByRole('combobox', { name: 'Minecraft Java' }).selectOption({ label: '26.3' })
  await expect(page.getByRole('alert')).toContainText('Tundra')
  await expect(button(page, 'Download datapack')).toBeDisabled()
})

test('public HTML contains no embedded originals and exports a selection with linked inputs', async ({ page }) => {
  const file = 'Biome Customizer.html'
  test.skip(!existsSync(file), 'Run npm run portable first')
  for (const project of Object.keys(projects)) {
    await page.route(releaseFor('3.0.0', project).url, (route) =>
      route.fulfill({
        contentType: 'application/zip',
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: testArchive('3.0.0', project),
      }),
    )
  }
  expect(readFileSync(file, 'utf8')).not.toMatch(/<script[^>]+type="application\/octet-stream"/)
  const imageUrl = 'https://geph.github.io/stardust-labs-biome-customizer/field/terralith__alpine_highlands.webp'
  await page.route(imageUrl, (route) => route.fulfill({ path: 'docs/field/terralith__alpine_highlands.webp' }))
  await page.goto(pathToFileURL(file).href)
  await click(page, 'Preview Alpine Highlands')
  await expect(page.locator('.gallery img')).toHaveAttribute('src', imageUrl)
  await page.locator('.gallery img').evaluate((img) => img.decode())
  await click(page, 'Close')
  await click(page, 'Incendium')
  await click(page, 'Clear all')
  await click(page, 'Magma Marsh')
  await click(page, 'Export datapack')
  await expect(button(page, 'Download datapack')).toBeEnabled()
  await page.getByText('Inspect the_nether.json').click()
  await expect(page.getByLabel('Nether JSON')).not.toHaveValue('')
  const data = JSON.parse(await page.getByLabel('Nether JSON').inputValue())
  expect(data.generator.biome_source.biomes.every((r) => r.biome === 'incendium:magma_marsh')).toBe(true)
})
