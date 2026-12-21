import { test, expect } from '@playwright/test';

const LOCALES = [
  { locale: 'en', title: 'Changelog', nav: 'Changelog' },
  { locale: 'es', title: 'Historial de versiones', nav: 'Versiones' },
  { locale: 'pt-BR', title: 'Histórico de versões', nav: 'Versões' },
] as const;

test.describe('Changelog page', () => {
  for (const { locale, title, nav } of LOCALES) {
    test(`renders the ${locale} changelog with stable releases and SEO metadata`, async ({ page }) => {
      const response = await page.goto(`/${locale}/changelog`);
      expect(response?.status()).toBe(200);

      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1')).toHaveText(title);

      const releases = page.locator('section[data-release]');
      await expect(releases).toHaveCount(11);
      await expect(releases.first()).toHaveAttribute('data-release', '0.5.0');
      await expect(releases.last()).toHaveAttribute('data-release', '0.1.0');
      await expect(page.locator('#v0\\.4\\.1')).toBeVisible();

      // Only the versions documented by a track link to that track.
      await expect(page.locator(`section[data-release="0.4.1"] a[href="/${locale}/docs/v0.4"]`)).toHaveCount(1);
      await expect(page.locator(`section[data-release="0.3.4"] a[href="/${locale}/docs/v0.3"]`)).toHaveCount(1);
      await expect(page.locator(`section[data-release="0.4.0"] a[href="/${locale}/docs/v0.4"]`)).toHaveCount(0);
      // 0.5.0 has no documentation track yet.
      await expect(page.locator(`section[data-release="0.5.0"] a[href^="/${locale}/docs"]`)).toHaveCount(0);

      await expect(
        page.locator('section[data-release="0.4.1"] a[href="https://github.com/GustavoBaranda/chatflow-agent/releases/tag/v0.4.1"]'),
      ).toHaveCount(1);

      // No prerelease versions are visible.
      await expect(page.locator('main')).not.toContainText(/\b\d+\.\d+\.\d+rc\d+\b/i);

      // Header navigation marks the changelog as the active page.
      const navLink = page.locator(`header nav a[href="/${locale}/changelog"]`);
      await expect(navLink).toHaveText(nav);
      await expect(navLink).toHaveAttribute('aria-current', 'page');

      // Footer links to the on-site changelog.
      await expect(page.locator(`footer a[href="/${locale}/changelog"]`)).toHaveCount(1);

      // SEO: canonical, reciprocal hreflang alternates, indexable.
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        `https://chatflowagent.org/${locale}/changelog`,
      );
      for (const alt of ['en', 'es', 'pt-BR', 'x-default']) {
        await expect(page.locator(`link[rel="alternate"][hreflang="${alt}"]`)).toHaveCount(1);
      }
      await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
    });
  }

  test('lists the changelog in the sitemap for every locale', async ({ request }) => {
    const response = await request.get('/sitemap.xml');
    expect(response.status()).toBe(200);
    const xml = await response.text();
    for (const { locale } of LOCALES) {
      expect(xml).toContain(`<loc>https://chatflowagent.org/${locale}/changelog</loc>`);
    }
  });
});
