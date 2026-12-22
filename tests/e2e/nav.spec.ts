import { expect, test } from '@playwright/test';

test('About in the nav goes to the about page', async ({ page }) => {
  await page.goto('./notes/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About' }).click();
  await expect(page).toHaveURL(/\/about\/$/);
});

test('Notes in the nav goes straight to the notes index from other pages', async ({ page }) => {
  await page.goto('./about/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Notes' }).click();
  await expect(page).toHaveURL(/\/notes\/$/);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 800 } });

  const LINKS = ['Projects', 'Writing', 'Notes', 'About'];

  test('Menu opens and closes the four page links; Contact and the theme toggle stay in the bar', async ({ page }) => {
    await page.goto('./');
    const nav = page.getByRole('navigation', { name: 'Main' });
    const menu = nav.getByRole('button', { name: 'Menu' });
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    for (const name of LINKS) await expect(nav.getByRole('link', { name, exact: true })).toBeHidden();
    await expect(nav.getByRole('link', { name: 'Contact', exact: true })).toBeVisible();
    await expect(page.locator('[data-theme-toggle]')).toBeVisible();

    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    for (const name of LINKS) await expect(nav.getByRole('link', { name, exact: true })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(menu).toBeFocused();

    await menu.click();
    await page.mouse.click(195, 700);
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
  });

  test('a menu link opens its page', async ({ page }) => {
    await page.goto('./writing/mingraph/phase-0-oop-finally-clicked/');
    const nav = page.getByRole('navigation', { name: 'Main' });
    await nav.getByRole('button', { name: 'Menu' }).click();
    await nav.getByRole('link', { name: 'Notes', exact: true }).click();
    await expect(page).toHaveURL(/\/notes\/$/);
  });

  test('a menu left open turns back into the normal bar on a wide window', async ({ page }) => {
    await page.goto('./');
    const nav = page.getByRole('navigation', { name: 'Main' });
    await nav.getByRole('button', { name: 'Menu' }).click();
    await page.setViewportSize({ width: 1200, height: 800 });
    await expect(nav.getByRole('button', { name: 'Menu' })).toBeHidden();
    for (const name of LINKS) await expect(nav.getByRole('link', { name, exact: true })).toBeVisible();
    const tops = await nav.locator('a[data-nav]').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
  });
});

test.describe('on a phone without JavaScript', () => {
  test.use({ viewport: { width: 390, height: 800 }, javaScriptEnabled: false });

  test('the page links show in the header and cover nothing', async ({ page }) => {
    await page.goto('./writing/');
    const nav = page.getByRole('navigation', { name: 'Main' });
    await expect(nav.getByRole('button', { name: 'Menu' })).toBeHidden();
    for (const name of ['Projects', 'Writing', 'Notes', 'About']) await expect(nav.getByRole('link', { name, exact: true })).toBeVisible();
    const header = (await page.locator('.site-header').boundingBox())!;
    const about = (await nav.getByRole('link', { name: 'About', exact: true }).boundingBox())!;
    expect(about.y + about.height).toBeLessThanOrEqual(header.y + header.height);
    const title = (await page.locator('h1').boundingBox())!;
    expect(title.y).toBeGreaterThanOrEqual(header.y + header.height);
  });
});

test('Contact in the header opens the About page at Get in touch', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./notes/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Contact', exact: true }).click();
  await expect(page).toHaveURL(/\/about\/#get-in-touch$/);
  await expect(page.locator('#get-in-touch h2')).toBeInViewport();
});
