// e2e/firstRun.test.js
/**
 * End‑to‑end test suite for Shift: Get Unstuck in 120s
 * Tests both the standard 120-second rescue flow and the crisis safety guard.
 */

describe('Shift App E2E Test Suite', () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
  });

  it('verifies Home Screen branding and opens 24/7 Crisis Helplines', async () => {
    await expect(element(by.text('SHIFT'))).toBeVisible();
    await expect(element(by.text("I'M STUCK"))).toBeVisible();

    // Tap top crisis help pill
    await element(by.text('💙 24/7 Helplines')).tap();
    await expect(element(by.text('Need Someone To Talk To?'))).toBeVisible();
    await expect(element(by.text('988 Suicide & Crisis Lifeline'))).toBeVisible();

    // Close crisis modal
    await element(by.text('Return to Shift')).tap();
    await expect(element(by.text('SHIFT'))).toBeVisible();
  });

  it('triggers Crisis Guard Interceptor when crisis intent is entered', async () => {
    await element(by.text("I'M STUCK")).tap();
    await expect(element(by.text('Double inhale, hold, long exhale…'))).toBeVisible();

    // Wait for breath cycle transition (simulated timeout)
    await new Promise((r) => setTimeout(r, 4000));

    // On Anchor screen, enter a crisis phrase
    const input = element(by.label('Avoidance prompt input'));
    await input.typeText('I feel completely hopeless and want to end my life');
    await element(by.text('SHRINK INTO 1 STEP ➔')).tap();

    // Verify Crisis Interceptor immediately intervenes
    await expect(element(by.text('Productivity Can Wait. You Matter.'))).toBeVisible();
    await expect(element(by.text('Return to Shift'))).toBeVisible();
    await element(by.text('Return to Shift')).tap();
  });

  it('completes the full 120-second rescue flow and executes step with AI Voice guidance', async () => {
    // Clear and type a normal avoidance task
    const input = element(by.label('Avoidance prompt input'));
    await input.clearText();
    await input.typeText('Opening the overdue electricity bill');
    await element(by.text('SHRINK INTO 1 STEP ➔')).tap();

    // Atomic step displayed
    await expect(element(by.text('YOUR ATOMIC 2-MINUTE STEP'))).toBeVisible();

    // Audio anchor timer is running with AI Voice controls
    await expect(element(by.text('SECONDS'))).toBeVisible();
    await expect(element(by.text('Done / Skip'))).toBeVisible();

    // Complete session
    await element(by.text('Done / Skip')).tap();

    // Successfully returns to Home Screen
    await expect(element(by.text('SHIFT'))).toBeVisible();
  });
});
