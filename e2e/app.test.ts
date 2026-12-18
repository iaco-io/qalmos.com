import { expect, test, type Page } from '@playwright/test'

// the agenda, ready, with nothing in it
test.beforeEach(async ({ page }) => {
  await page.goto('/agenda')
  await expect(page.locator('.field input')).toBeVisible()
})

// a new entry, typed and sent with the keyboard
async function add(page: Page, title: string) {
  await page.locator('.field input').fill(title)
  await page.keyboard.press('Enter')
  await expect(row(page, title)).toBeVisible()
}

const row = (page: Page, title: string) => page.locator('.entry', { hasText: title })

// its editor, opened with a tap (the keyboard closed first: the bars it hid come back and move the list)
async function open(page: Page, title: string) {
  await page.locator('.field input').blur()
  await row(page, title).locator('.title').click()
  await expect(page.locator('.editor').getByRole('textbox', { name: 'title' })).toBeFocused()
}

// a swipe on a row, with the mouse (right: done; left: its buttons)
async function swipe(page: Page, title: string, by: number) {
  const box = (await row(page, title).boundingBox())!
  const y = box.y + box.height / 2
  const x = by > 0 ? box.x + 30 : box.x + box.width - 30
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + by, y, { steps: 8 })
  await page.mouse.up()
}

// the search bar, pulled down with the wheel at the top of the list
async function openSearch(page: Page) {
  await page.mouse.move(195, 400)
  await page.mouse.wheel(0, -150)
  await expect(page.locator('.search input')).toBeFocused()
}

test('a swipe to the right marks it done, and back', async ({ page }) => {
  await add(page, 'water the plants')
  await swipe(page, 'water the plants', 120)
  await expect(row(page, 'water the plants')).toHaveClass(/done/)
  await swipe(page, 'water the plants', 120)
  await expect(row(page, 'water the plants')).not.toHaveClass(/done/)
})

test('a swipe to the left shows its buttons, and one moves it to tomorrow', async ({ page }) => {
  await add(page, 'buy oat milk')
  await swipe(page, 'buy oat milk', -160)
  await row(page, 'buy oat milk').getByRole('button', { name: 'move to tomorrow' }).click()
  await expect(row(page, 'buy oat milk')).toHaveCount(0)
})

test('a new folder, and an entry moved into it from its editor', async ({ page }) => {
  await page.locator('.inbox').click()
  await page.getByRole('button', { name: 'new folder' }).click()
  await page.keyboard.type('home')
  await page.keyboard.press('Enter')
  await expect(page.locator('.folderbar [aria-selected=true]')).toHaveText('home')
  await page.locator('.inbox').click() // back to the day

  await add(page, 'paint the door')
  await open(page, 'paint the door')
  await page.locator('.editor').getByRole('button', { name: 'move to a folder' }).click()
  await page.locator('dialog[open]').getByRole('button', { name: 'home' }).click()
  await page.getByRole('button', { name: 'move to that folder' }).click()
  await expect(page.locator('.editor .end')).toContainText('home')
})

test('the me page: notes go into the notebook shown, and open with no status', async ({ page }) => {
  await page.goto('/me')
  await expect(page.locator('.notebooks button[aria-pressed=true]')).toHaveText('📒') // the first, by itself
  await page.getByRole('button', { name: 'new notebook' }).click()
  await page.keyboard.type('🍎 groceries')
  await page.keyboard.press('Enter')
  await expect(page.locator('.notebooks button[aria-pressed=true]')).toHaveText('🍎')
  await expect(page.locator('dialog[open]')).toHaveCount(0) // closed (giving focus back) before typing on

  await page.locator('.field input').fill('apples')
  await page.keyboard.press('Enter')
  await page.locator('.field input').blur()
  await page.locator('.note', { hasText: 'apples' }).click()
  await expect(page.locator('.editor').getByRole('textbox', { name: 'title' })).toHaveValue('apples')
  await expect(page.locator('.editor .status')).toHaveCount(0)
})

test('notes: markdown, a checkbox to tick, a link', async ({ page }) => {
  await add(page, 'plan the trip')
  await open(page, 'plan the trip')
  await page.keyboard.press('Enter') // on to the notes (once their editor has loaded)
  await expect(page.locator('.cm-content')).toBeFocused()
  await page.keyboard.type('read [the guide](https://example.org)')
  await page.keyboard.press('Enter')
  await page.keyboard.type('- [ ] book the train')

  // gone and back: it was all saved, and it shows as it reads (the title is focused, not the notes)
  const reopen = async () => {
    await page.locator('.editor').getByRole('button', { name: 'back' }).click()
    await expect(page.locator('.editor')).toHaveCount(0)
    await open(page, 'plan the trip')
  }
  await reopen()
  await expect(page.locator('.cm-content')).toContainText('read the guide') // what was saved, as it reads
  await expect(page.locator('.cm-link.cm-named')).toHaveText('the guide')
  const box = page.locator('.cm-box')
  await expect(box).toHaveAttribute('aria-checked', 'false')
  await box.click()
  await expect(box).toHaveAttribute('aria-checked', 'true')
  await reopen()
  await expect(page.locator('.cm-box')).toHaveAttribute('aria-checked', 'true')
})

test('search: pulled down, it finds titles from three letters, with . and .*', async ({ page }) => {
  for (const title of ['call mum', 'cell phone', 'call the bank', 'save 50% more']) await add(page, title)
  await openSearch(page)
  const titles = page.locator('.entry .title')

  await page.keyboard.type('ca')
  await expect(titles).toHaveCount(4) // two letters: the day as it was
  await page.keyboard.type('ll')
  await expect(titles).toHaveText(['call the bank', 'call mum'])
  await page.locator('.search input').fill('c.ll')
  await expect(titles).toHaveCount(3)
  await page.locator('.search input').fill('call.*bank')
  await expect(titles).toHaveText(['call the bank'])
  await page.locator('.search input').fill('50%')
  await expect(titles).toHaveText(['save 50% more'])
  await page.keyboard.press('Enter') // the keyboard's search key puts it away, the results stay
  await expect(page.locator('.search input')).not.toBeFocused()
  await expect(titles).toHaveText(['save 50% more'])
  await page.locator('.search input').fill('nothing like it')
  await expect(page.getByLabel('nothing found')).toBeVisible()

  // the X: empties the field, then closes the bar
  await page.getByRole('button', { name: 'clear' }).click()
  await expect(page.locator('.search input')).toHaveValue('')
  await page.getByRole('button', { name: 'close search' }).click()
  await expect(page.locator('.search')).toHaveCSS('height', '0px')
})

test('it opens offline, once its service worker is in', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', "playwright's webkit can't reload offline (an internal error), unlike safari")
  await add(page, 'still here')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()
  await expect(row(page, 'still here')).toBeVisible()
})

test('settings: a backup exported here comes back in a fresh app', async ({ page, browser }) => {
  await page.goto('/me')
  await expect(page.locator('.notebooks button[aria-pressed=true]')).toHaveText('📒')
  await page.locator('.field input').fill('a note to keep')
  await page.keyboard.press('Enter')
  await expect(page.locator('.note', { hasText: 'a note to keep' })).toBeVisible()
  await page.getByRole('button', { name: 'settings' }).click({ force: true }) // through the notes' scroller
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'export' }).first().click()
  await page.getByRole('button', { name: 'save the backup' }).click() // open: no password
  const backup = await (await downloading).path()

  const fresh = await (await browser.newContext()).newPage()
  await fresh.goto('/me')
  await expect(fresh.locator('.note')).toHaveCount(0)
  await expect(fresh.locator('.notebooks button[aria-pressed=true]')).toHaveText('📒') // its own, empty: it gives way
  await fresh.getByRole('button', { name: 'settings' }).click({ force: true }) // through the notes' scroller
  await fresh.locator('.settings input[type=file]').setInputFiles(backup)
  await expect(fresh.locator('.settings')).toContainText('added')
  await fresh.getByRole('button', { name: 'back' }).click()
  await expect(fresh.locator('.note', { hasText: 'a note to keep' })).toBeVisible()
})
