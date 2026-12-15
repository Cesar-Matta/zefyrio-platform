import { test, expect } from '@playwright/test';

test('dashboard and logbook remain reachable without data services', async ({ page }) => {
  await page.route('**/api/notams**', route => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'offline' }) }));
  await page.route('**/api/sessions**', route => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'offline' }) }));
  await page.goto('/');
  await expect(page.locator('main')).toBeVisible();
  await page.getByRole('button', { name: /^(Bitácora|Logbook|Diário)$/ }).first().click();
  await expect(page.getByRole('button', { name: /^(Vuelos|Flights|Voos)$/ }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^(Vuelo|Flight|Voo)$/ }).first()).toBeVisible();
});
