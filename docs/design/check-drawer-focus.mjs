import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

// Standalone-reference regression check, not a production E2E target.
// Uses the existing Playwright installation; no downloads or network calls.
const browser = await chromium.launch({
    executablePath: process.env.UX_T01_CHROMIUM_EXECUTABLE || undefined,
});
const results = { browser: browser.version(), navigationChecks: 0, dismissalChecks: 0 };

async function settledClose(page) {
    await page.waitForFunction(() => !document.querySelector('dialog').open);
    // R1: an immediate focus assertion can pass before the queued close event.
    await page.waitForTimeout(200);
}

try {
    for (const portal of ['restaurant-portal', 'admin-portal']) {
        const page = await browser.newPage();
        const errors = [];
        const requests = [];
        page.on('pageerror', (error) => errors.push(error.message));
        page.on('request', (request) => {
            if (!request.url().startsWith('file:')) requests.push(request.url());
        });
        const url = new URL(`./${portal}/screens/foundations/wireframe.html`, import.meta.url).href;
        await page.goto(url);
        const destinations = await page
            .locator('.drawer a')
            .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
        for (const viewport of [
            { width: 390, height: 1000 },
            { width: 320, height: 1000 },
            { width: 390, height: 480 },
        ]) {
            await page.setViewportSize(viewport);
            for (const destination of destinations) {
                for (const mode of ['pointer', 'keyboard']) {
                    await page.goto(url);
                    await page.locator('[data-open-drawer]').click();
                    const link = page.locator(`.drawer a[href="${destination}"]`);
                    if (mode === 'keyboard') {
                        await link.focus();
                        await page.keyboard.press('Enter');
                    } else {
                        await link.click();
                    }
                    await settledClose(page);
                    const summary = page.locator(`${destination} summary`);
                    const context = `${portal} ${viewport.width}x${viewport.height} ${mode} ${destination}`;
                    assert(
                        await page.locator(destination).evaluate((element) => element.open),
                        context,
                    );
                    assert(
                        await summary.evaluate((element) => element === document.activeElement),
                        `${context}: settled focus must stay on destination`,
                    );
                    // Determine the next architecture summary from actual document order.
                    const nextId = await summary.evaluate((element) => {
                        const summaries = [...document.querySelectorAll('.architecture summary')];
                        return summaries[summaries.indexOf(element) + 1]?.parentElement.id;
                    });
                    await page.keyboard.press('Tab');
                    await page.waitForTimeout(50);
                    if (nextId) {
                        assert(
                            await page
                                .locator(`#${nextId} summary`)
                                .evaluate((element) => element === document.activeElement),
                            `${context}: next Tab must continue from destination`,
                        );
                    } else {
                        assert(
                            !(await page
                                .locator('[data-open-drawer]')
                                .evaluate((element) => element === document.activeElement)),
                            `${context}: next Tab must not restart at opener`,
                        );
                    }
                    results.navigationChecks++;
                }
            }
            // Reopen after navigation without reloading: no stale destination may leak.
            for (const dismissal of ['Escape', 'close', 'backdrop']) {
                await page.locator('[data-open-drawer]').click();
                if (dismissal === 'Escape') {
                    await page.keyboard.press('Escape');
                } else if (dismissal === 'close') {
                    await page.locator('[data-close-drawer]').click();
                } else {
                    const bounds = await page.locator('.drawer').boundingBox();
                    assert(bounds && bounds.x > 0);
                    await page.mouse.click(bounds.x / 2, viewport.height / 2);
                }
                await settledClose(page);
                assert(
                    await page
                        .locator('[data-open-drawer]')
                        .evaluate((element) => element === document.activeElement),
                    `${portal} ${dismissal}: settled dismissal focus must return to opener`,
                );
                results.dismissalChecks++;
            }
        }
        assert.deepEqual(errors, []);
        assert.deepEqual(requests, []);
        await page.close();
    }
    console.log(JSON.stringify(results, null, 2));
} finally {
    await browser.close();
}
