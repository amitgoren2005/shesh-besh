import { expect, test, type Page } from '@playwright/test';

type Snap = { phase: string; turn: 'w' | 'b'; movable: number[]; dests: { to: number }[]; canDone: boolean };
type Hook = { __sb: { game: { getSnapshot(): Snap } | null; setSettings(p: object): void } };
const snap = (page: Page) => page.evaluate(() => {
  const g = (window as unknown as Hook).__sb.game; if (!g) return null;
  const s = g.getSnapshot();
  return { phase: s.phase, turn: s.turn, movable: s.movable, dests: s.dests.map(d => d.to), canDone: s.canDone };
});

async function startPvp(page: Page, opponent: string) {
  await page.getByRole('button', { name: /משחק חדש/ }).click();
  await page.getByRole('button', { name: 'שני שחקנים' }).click();
  await page.getByPlaceholder('יריב חדש – הקלד שם').fill(opponent);
  await page.getByRole('button', { name: 'התחל משחק' }).click();
}

/** Plays both sides through the real controls until the game ends. */
async function playToEnd(page: Page) {
  let rolls = 0;
  for (let i = 0; i < 6000; i++) {
    const s = await snap(page);
    if (!s) { await page.waitForTimeout(100); continue; }
    if (s.phase === 'over') return rolls;
    if (s.phase === 'await-roll') { await page.getByRole('button', { name: 'הטל' }).click(); rolls++; continue; }
    if (s.phase === 'human') {
      if (s.canDone || !s.movable.length) { await page.locator('.done-btn:not(.dim)').click(); continue; }
      await page.locator(`rect[data-p="${s.movable[0]}"]`).dispatchEvent('pointerdown');
      const to = (await snap(page))!.dests[0];
      if (to !== undefined) await page.locator(`rect[data-p="${to}"]`).dispatchEvent('pointerdown');
      continue;
    }
    await page.waitForTimeout(60);
  }
  throw new Error('game did not finish');
}

test('two players: full game, rematch, stats, rename, history, delete', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto('/?e2e');
  await page.evaluate(() => (window as unknown as Hook).__sb.setSettings({ sound: false }));

  await startPvp(page, 'דני');
  await expect(page.getByText(/דני מתחיל|אתה מתחיל|תיקו/)).toBeVisible();
  await page.screenshot({ path: 'test-results/pvp-opening.png' });
  const rolls = await playToEnd(page);
  expect(rolls).toBeGreaterThan(10);

  // Two result cards: one for each player. Mine has the rematch button.
  await expect(page.locator('.overlay .dialog')).toHaveCount(2);
  await expect(page.getByText('ניצחת!')).toHaveCount(1); // exactly one winner card…
  await expect(page.getByText(/^(הפסדת|דני ניצח)$/)).toHaveCount(1); // …and one loser card
  await page.screenshot({ path: 'test-results/pvp-over.png' });
  await page.getByRole('button', { name: 'משחק נוסף מול דני' }).click();
  await expect(page.locator('.panel')).toContainText('דני');
  await expect(page.locator('.panel')).toContainText(/1 ניצחונות|1 הפסדים/);

  // Leave the rematch and check the opponents statistics.
  await page.getByRole('button', { name: 'תפריט' }).click();
  await page.getByRole('button', { name: /^סטטיסטיקה/ }).click();
  await page.getByRole('button', { name: 'מול יריבים' }).click();
  const row = page.locator('tr', { hasText: 'דני' });
  await expect(row).toBeVisible();
  await expect(row.locator('td').nth(1)).toHaveText('1');
  await page.screenshot({ path: 'test-results/pvp-stats.png' });

  // Rename: "דני" -> "דניאל" everywhere.
  await page.getByRole('button', { name: 'אפשרויות עבור דני' }).click();
  await page.getByRole('button', { name: 'שינוי שם' }).click();
  await page.locator('.dialog input').fill('דניאל');
  await page.getByRole('button', { name: 'שמור' }).click();
  await expect(page.locator('tr', { hasText: 'דניאל' })).toBeVisible();

  // History shows the opponent and can be filtered by them.
  await page.getByRole('button', { name: 'חזרה' }).click();
  await page.getByRole('button', { name: /היסטוריה/ }).click();
  await expect(page.getByText(/נגד דניאל/).first()).toBeVisible();
  await page.getByLabel('יריב').selectOption({ label: 'דניאל' });
  await expect(page.locator('.row')).toHaveCount(2);
  await page.screenshot({ path: 'test-results/pvp-history.png' });

  // Delete the opponent and all their games.
  await page.getByRole('button', { name: 'חזרה' }).click();
  await page.getByRole('button', { name: /סטטיסטיקה/ }).click();
  await page.getByRole('button', { name: 'מול יריבים' }).click();
  await page.getByRole('button', { name: 'אפשרויות עבור דניאל' }).click();
  await page.getByRole('button', { name: 'מחיקת יריב' }).click();
  await page.getByRole('button', { name: 'מחק' }).click();
  await expect(page.locator('tr', { hasText: 'דניאל' })).toHaveCount(0);

  expect(errors).toEqual([]);
});

test('two players: a game survives an app reload', async ({ page }) => {
  await page.goto('/?e2e');
  await startPvp(page, 'רוני');
  await expect.poll(async () => (await snap(page))?.phase, { timeout: 20_000 }).toBe('await-roll');
  await page.getByRole('button', { name: 'הטל' }).click();
  await expect.poll(async () => (await snap(page))?.phase, { timeout: 10_000 }).toBe('human');
  const before = await page.evaluate(() => (window as unknown as { __sb: { game: { getSnapshot(): { turn: string; dice: { v: number }[] } } } }).__sb.game.getSnapshot());

  await page.reload();
  await page.getByRole('button', { name: /המשך:/ }).click();
  await expect.poll(async () => (await snap(page))?.phase, { timeout: 10_000 }).toBe('human');
  const after = await page.evaluate(() => (window as unknown as { __sb: { game: { getSnapshot(): { turn: string; dice: { v: number }[] } } } }).__sb.game.getSnapshot());
  expect(after.turn).toBe(before.turn);
  expect(after.dice.map(d => d.v)).toEqual(before.dice.map(d => d.v)); // same roll, no re-rolling by reloading
  await expect(page.locator('.panel')).toContainText('רוני');
});
