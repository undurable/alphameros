/**
 * Phase 1 acceptance: a new user learns the alphabet as a guest, creates an
 * account, finds the progress on another device, exports and deletes it.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { readContent } from '../src/lib/content/load.ts';
import { localize, readTranslation } from '../src/lib/content/localize.ts';
import { E2E_DIR } from '../playwright.config.ts';

const { content } = readContent(resolve('content'));
const italian = localize(
  content,
  readTranslation(resolve('content'), 'it').translation,
  'it',
).content;
const found = content.lessons.find((l) => l.id === 'alphabet');
if (!found) throw new Error('alphabet lesson missing');
const alphabet = found;

function lastMail(email: string) {
  const lines = readFileSync(`${E2E_DIR}/mail.jsonl`, 'utf8').trim().split('\n');
  return lines
    .map((l) => JSON.parse(l) as { to: string; subject: string; text: string })
    .filter((m) => m.to === email)
    .at(-1);
}

function lastMagicLink(email: string): string {
  const mail = lastMail(email);
  const url = mail?.text.match(/https?:\/\/\S+/)?.[0];
  if (!url) throw new Error(`no magic link for ${email}`);
  return url;
}

async function signIn(page: Page, email: string) {
  await page.goto('/account/');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
  await expect(page.getByTestId('link-sent')).toBeVisible();
  await page.goto(lastMagicLink(email));
  await expect(page).toHaveURL(/\/learn\/$/);
}

/** Play a lesson answering everything correctly, using the content as the answer key. */
async function playLesson(page: Page, id: string) {
  const lesson = content.lessons.find((l) => l.id === id);
  if (!lesson) throw new Error(`lesson ${id} missing`);
  await page.goto(`/learn/${id}/`);
  await page.getByRole('button', { name: 'Start the lesson' }).click();
  for (const [i, ex] of lesson.exercises.entries()) {
    await expect(page.locator('.progress-count')).toHaveText(`${i + 1}/${lesson.exercises.length}`);
    await expect(page.getByText(ex.prompt, { exact: true })).toBeVisible();
    if (ex.type === 'match') {
      for (const pair of ex.pairs) {
        const key = `${pair.itemType}:${pair.itemId}`;
        await page.locator(`[aria-label="Greek"] [data-key="${key}"]`).click();
        await page.locator(`[aria-label="Matches"] [data-key="${key}"]`).click();
      }
    } else if (ex.type === 'read-greek') {
      await page.getByRole('button', { name: ex.answers[0], exact: true }).click();
    } else {
      throw new Error(`playLesson cannot answer ${ex.type}`);
    }
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  await expect(page.getByRole('heading', { name: /complete$/ })).toBeVisible();
}

const playAlphabet = (page: Page) => playLesson(page, alphabet.id);

test('guest → account → second device → export → delete', async ({ page, browser }) => {
  const consoleErrors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
  const email = `learner-${Date.now()}@example.com`;

  // 1. Guest learns the alphabet. The home page first invites to start, then to resume.
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Start with the alphabet' })).toBeVisible();
  await playAlphabet(page);
  await expect(page.getByText('answers right', { exact: false })).toBeVisible();
  await expect(page.getByTestId('save-progress')).toBeVisible();

  const next = [...content.lessons].sort((a, b) => a.order - b.order)[1];
  if (!next) throw new Error('a second lesson is needed');
  await page.goto('/');
  const resume = page.getByRole('link', { name: `Resume: lesson ${next.order} · ${next.title}` });
  await expect(resume).toHaveAttribute('href', `/learn/${next.id}/`);
  await expect(page.getByRole('link', { name: 'Start with the alphabet' })).toHaveCount(0);

  await page.goto('/words/');
  const alpha = page.locator('li[data-key="letter:alpha"]');
  await expect(alpha).toContainText('Vivid');
  await expect(alpha).toContainText(/starts fading in \d+ hours/);

  // 2. Create an account: guest progress is merged.
  await page.getByRole('link', { name: 'Account' }).click();
  await signIn(page, email);
  await expect(page.locator('.lessons li').first()).toContainText('Done');

  // 3. Another device (fresh browser context) finds the same progress.
  const other = await browser.newContext();
  const page2 = await other.newPage();
  await signIn(page2, email);
  await page2.goto('/words/');
  await expect(page2.locator('.words li')).toHaveCount(alphabet.letterIds.length);
  await expect(page2.locator('li[data-key="letter:omega"]')).toBeVisible();

  // 4. Export from the second device.
  await page2.goto('/account/');
  await expect(page2.getByTestId('signed-in-as')).toContainText(email);
  const downloadPromise = page2.waitForEvent('download');
  await page2.getByRole('link', { name: 'Download my data (JSON)' }).click();
  const download = await downloadPromise;
  const exported = JSON.parse(readFileSync(await download.path(), 'utf8')) as {
    user: { email: string };
    reviewEvents: unknown[];
  };
  expect(exported.user.email).toBe(email);
  expect(exported.reviewEvents.length).toBeGreaterThanOrEqual(alphabet.letterIds.length);

  // 5. Delete the account.
  await page2.getByText('Delete my account', { exact: true }).first().click();
  await page2.getByLabel('Confirmation').fill('delete');
  await page2.getByRole('button', { name: 'Delete my account' }).click();
  await expect(page2).toHaveURL(/\/\?deleted=1$/);
  await other.close();

  // The first device's session is gone too; signing up again starts from zero.
  await page.goto('/account/');
  await expect(page.getByLabel('Email')).toBeVisible();
  await signIn(page, email);
  await page.goto('/words/');
  await expect(page.getByText('No words yet.')).toBeVisible();

  // No CSP violations or script errors along the way (401s from /api/me are expected).
  expect(consoleErrors.filter((e) => !e.includes('401'))).toEqual([]);
});

test('exercises answered wrong can be redone at the end of the lesson', async ({ page }) => {
  const [first, second] = alphabet.exercises.filter((ex) => ex.type === 'read-greek');
  if (!first || !second) throw new Error('alphabet needs two read-greek exercises');
  const missed = [first, second];
  const answer = async (ex: (typeof alphabet.exercises)[number], right: boolean) => {
    await expect(page.getByText(ex.prompt, { exact: true })).toBeVisible();
    if (ex.type === 'match') {
      for (const pair of ex.pairs) {
        const key = `${pair.itemType}:${pair.itemId}`;
        await page.locator(`[data-column="greek"] [data-key="${key}"]`).click();
        await page.locator(`[data-column="matches"] [data-key="${key}"]`).click();
      }
    } else if (ex.type === 'read-greek') {
      const choice = right ? ex.answers[0] : ex.distractors[0];
      await page.getByRole('button', { name: choice, exact: true }).click();
    }
    await page.getByRole('button', { name: 'Continue' }).click();
  };

  await page.goto('/learn/alphabet/');
  await page.getByRole('button', { name: 'Start the lesson' }).click();
  for (const ex of alphabet.exercises) await answer(ex, !missed.includes(ex));
  await expect(page.getByRole('heading', { name: /complete$/ })).toBeVisible();
  const score = await page.getByText('answers right', { exact: false }).textContent();

  // Only the two missed exercises come back; one is missed again.
  await page.getByRole('button', { name: 'Redo the 2 exercises you got wrong' }).click();
  await expect(page.locator('.progress-count')).toHaveText('1/2');
  await answer(first, true);
  await answer(second, false);
  await expect(page.getByRole('heading', { name: /complete$/ })).toBeVisible();
  await expect(page.getByText('answers right', { exact: false })).toHaveText(score ?? '');

  await page.getByRole('button', { name: 'Redo the exercise you got wrong' }).click();
  await expect(page.locator('.progress-count')).toHaveText('1/1');
  await answer(second, true);
  await expect(page.getByRole('heading', { name: /complete$/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Redo/ })).toHaveCount(0);
  await expect(page.locator('.lesson-end .weak')).toHaveCount(0);
});

test('theory: opens on the lesson intro and over an exercise, without losing the place', async ({
  page,
}) => {
  const lesson = italian.lessons.find((l) => l.id === 'the-priestess');
  const theory = italian.theory.find((t) => t.id === 'first-declension-feminine');
  const section = theory?.sections[0];
  if (!lesson || !section) throw new Error('lesson or theory missing');
  const heading = page.getByRole('heading', { name: section.title });
  const open = page.getByRole('button', { name: 'Teoria' });

  await page.goto('/it/learn/the-priestess/');
  await expect(heading).toBeHidden();
  await page.getByText('Approfondisci, con esempi').click();
  await expect(heading).toBeVisible();

  await page.getByRole('button', { name: 'Inizia la lezione' }).click();
  for (const ex of lesson.exercises) {
    await expect(page.getByText(ex.prompt, { exact: true })).toBeVisible();
    if (ex.type === 'match') {
      await expect(open).toHaveCount(0);
      for (const pair of ex.pairs) {
        const key = `${pair.itemType}:${pair.itemId}`;
        await page.locator(`[data-column="greek"] [data-key="${key}"]`).click();
        await page.locator(`[data-column="matches"] [data-key="${key}"]`).click();
      }
    } else if (ex.type === 'read-greek') {
      if (ex.id === 'priestess-pattern-1') break;
      await page.getByRole('button', { name: ex.answers[0], exact: true }).click();
    }
    await page.getByRole('button', { name: 'Continua' }).click();
  }
  const place = await page.locator('.progress-count').textContent();
  await open.click();
  await expect(heading).toBeVisible();
  await page.getByRole('button', { name: 'Torna all’esercizio' }).click();
  await expect(heading).toBeHidden();
  await open.click();
  await page.keyboard.press('Escape');
  await expect(heading).toBeHidden();
  await expect(open).toBeFocused();
  await expect(page.locator('.progress-count')).toHaveText(place ?? '');
});

test('finds: a lesson brings back a word of the tablet, and it can be reviewed', async ({
  page,
}) => {
  await page.goto('/finds/');
  const find = page.getByTestId('find-petelia-tablet');
  await expect(find).toHaveAttribute('data-stage', 'none');
  await expect(find.getByRole('button', { name: 'a word not found yet' })).toHaveCount(6);

  await playLesson(page, 'first-words');
  await expect(page.getByText('You found a word of an ancient text')).toBeVisible();
  await expect(find.getByRole('button', { name: 'καὶ' })).toBeVisible();

  await page.getByRole('link', { name: 'Your finds' }).click();
  await expect(page).toHaveURL(/\/finds\/$/);
  await expect(find).toHaveAttribute('data-stage', 'vivid');
  await expect(find.getByRole('button', { name: 'a word not found yet' })).toHaveCount(5);
  await find.getByRole('button', { name: 'καὶ' }).click();
  await expect(find.locator('.find-tip')).toHaveText('καὶ: and');
  await expect(find.getByRole('link', { name: 'Next word: lesson 3' })).toHaveAttribute(
    'href',
    '/learn/the-world/',
  );

  // Only the words of the find, even when nothing else is fading.
  await page.goto('/review/?find=petelia-tablet');
  await expect(page.locator('.progress-count')).toHaveText('1/1');
  await page.getByRole('button', { name: 'and; also', exact: true }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('The find comes back together')).toBeVisible();
});

test('lesson controls are reachable by keyboard', async ({ page }) => {
  await page.goto('/learn/alphabet/');
  await page.getByRole('button', { name: 'Start the lesson' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[aria-label="Greek"] button').first()).toBeVisible();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    if (await page.locator('[aria-label="Greek"] button:focus').count()) break;
  }
  await expect(page.locator('[aria-label="Greek"] button:focus')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(page.locator('[aria-label="Greek"] button[aria-pressed="true"]')).toHaveCount(1);
});

test('theme: follows the system, can be forced, and persists', async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: 'dark' });
  const page = await context.newPage();
  const bg = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);

  await page.goto('/account/');
  expect(await bg()).toBe('rgb(26, 22, 18)'); // system says dark

  await page.getByRole('radio', { name: 'Light' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(await bg()).toBe('rgb(242, 233, 216)');

  await page.goto('/learn/'); // persists across pages, applied before paint
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(await bg()).toBe('rgb(242, 233, 216)');

  await page.goto('/account/');
  await page.getByRole('radio', { name: 'Light' }).focus();
  await page.keyboard.press('ArrowRight'); // radio group: arrows move the choice
  await expect(page.getByRole('radio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'true');
  expect(await bg()).toBe('rgb(26, 22, 18)');

  await page.getByRole('radio', { name: 'System' }).click();
  expect(await page.evaluate(() => localStorage.getItem('alphameros-theme'))).toBeNull();
  await context.close();
});

test('language: an Italian browser arrives in Italian, and the switch is remembered', async ({
  browser,
}) => {
  const context = await browser.newContext({ locale: 'it-IT' });
  const page = await context.newPage();

  // Arriving on an English page goes to the same page in Italian.
  await page.goto('/learn/');
  await expect(page).toHaveURL(/\/it\/learn\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');

  // Choosing English sticks, within the site and on the next visit.
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/learn\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.goto('/');
  expect(new URL(page.url()).pathname).toBe('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await context.close();

  // Any other browser language stays in English, and /it/ is always honoured.
  const other = await browser.newContext({ locale: 'de-DE' });
  const otherPage = await other.newPage();
  await otherPage.goto('/learn/');
  await expect(otherPage).toHaveURL(/\/learn\/$/);
  await expect(otherPage.locator('html')).toHaveAttribute('lang', 'en');
  await otherPage.goto('/it/learn/');
  await expect(otherPage.locator('html')).toHaveAttribute('lang', 'it');
  await other.close();
});

test('Italian: switch language, play a lesson, sign in and come back in Italian', async ({
  page,
}) => {
  const lesson = italian.lessons.find((l) => l.id === 'first-words');
  if (!lesson) throw new Error('first-words lesson missing');
  const email = `lettore-${Date.now()}@example.com`;

  // The switch leads to the same page in the other language.
  await page.goto('/learn/');
  await page.getByRole('link', { name: 'Italiano' }).click();
  await expect(page).toHaveURL(/\/it\/learn\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.getByRole('heading', { name: 'Lezioni', level: 1 })).toBeVisible();

  // Play a lesson in Italian, with the Italian content as the answer key.
  await page.getByRole('link', { name: `${lesson.order}. ${lesson.title}` }).click();
  await expect(page).toHaveURL(/\/it\/learn\/first-words\/$/);
  await page.getByRole('button', { name: 'Inizia la lezione' }).click();
  for (const ex of lesson.exercises) {
    await expect(page.getByText(ex.prompt, { exact: true })).toBeVisible();
    if (ex.type === 'match') {
      for (const pair of ex.pairs) {
        const key = `${pair.itemType}:${pair.itemId}`;
        await page.locator(`[data-column="greek"] [data-key="${key}"]`).click();
        await page.locator(`[data-column="matches"] [data-key="${key}"]`).click();
      }
    } else if (ex.type === 'read-greek') {
      await page.getByRole('button', { name: ex.answers[0], exact: true }).click();
    }
    await page.getByRole('button', { name: 'Continua' }).click();
  }
  await expect(page.getByRole('heading', { name: `${lesson.title}: completata` })).toBeVisible();

  // Sign in from the Italian account page: Italian email, back to /it/.
  await page.getByRole('link', { name: 'Crea un account' }).click();
  await expect(page).toHaveURL(/\/it\/account\/$/);
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Inviami un link di accesso' }).click();
  await expect(page.getByTestId('link-sent')).toContainText('Controlla la posta');
  expect(lastMail(email)?.subject).toBe('Il tuo link di accesso ad Alphameros');
  await page.goto(lastMagicLink(email));
  await expect(page).toHaveURL(/\/it\/learn\/$/);
  await expect(page.locator('.lessons li').nth(1)).toContainText('Fatta');

  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/learn\/$/);
  await expect(page.locator('.lessons li').nth(1)).toContainText('Done');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the lesson list links every lesson, and a lesson shows what it teaches', async ({
    page,
  }) => {
    await page.goto('/learn/');
    for (const l of content.lessons) {
      await expect(page.getByRole('link', { name: `${l.order}. ${l.title}` })).toHaveAttribute(
        'href',
        `/learn/${l.id}/`,
      );
    }

    const lesson = italian.lessons.find((l) => l.id === 'memory');
    if (!lesson) throw new Error('memory lesson missing');
    await page.goto('/it/learn/memory/');
    await expect(page.getByRole('heading', { name: lesson.title, level: 1 })).toBeVisible();
    for (const objective of lesson.objectives) {
      await expect(page.getByText(objective, { exact: true })).toBeVisible();
    }
    const words = page.getByRole('list', { name: 'Parole di questa lezione' }).locator('li');
    await expect(words).toHaveCount(lesson.lemmaIds.length);
    await expect(words.first()).toContainText('μνήμη');
    await expect(words.first()).toContainText('mnēmē');

    await page.goto('/learn/alphabet/');
    await expect(
      page.getByRole('list', { name: 'Letters in this lesson' }).locator('li'),
    ).toHaveCount(alphabet.letterIds.length);
  });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`every page renders without CSP or script errors (${colorScheme})`, async ({ browser }) => {
    test.slow(); // 20 pages, each waiting for network idle
    const context = await browser.newContext({ colorScheme });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on(
      'console',
      (m) => m.type() === 'error' && !m.text().includes('401') && errors.push(m.text()),
    );
    page.on('pageerror', (e) => errors.push(e.message));
    for (const path of [
      '/',
      '/learn/',
      '/learn/alphabet/',
      '/learn/memory/',
      '/words/',
      '/finds/',
      '/review/',
      '/oracle/',
      '/account/',
      '/privacy/',
      '/it/',
      '/it/learn/',
      '/it/learn/alphabet/',
      '/it/learn/memory/',
      '/it/words/',
      '/it/finds/',
      '/it/review/',
      '/it/oracle/',
      '/it/account/',
      '/it/privacy/',
    ]) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
    }
    expect(errors).toEqual([]);
    await context.close();
  });
}

test('transliteration stays hidden until the learner asks for it', async ({ page }) => {
  const lesson = content.lessons.find((l) => l.order === 2);
  if (!lesson) throw new Error('lesson 2 missing');
  const translit = page.locator('.question [lang="grc-Latn"]');
  const toggle = page.getByTestId('translit-toggle');
  await page.goto(`/learn/${lesson.id}/`);
  await page.getByRole('button', { name: 'Start the lesson' }).click();
  let sawMatch = false;
  for (const ex of lesson.exercises) {
    await expect(page.getByText(ex.prompt, { exact: true })).toBeVisible();
    if (ex.type === 'match') {
      if (!sawMatch) {
        // Greek only on the tiles; the toggle reveals the transliteration.
        await expect(page.locator('[aria-label="Greek"] [lang="grc-Latn"]')).toHaveCount(0);
        await toggle.click();
        await expect(page.locator('[aria-label="Greek"] [lang="grc-Latn"]')).toHaveCount(
          ex.pairs.length,
        );
        await toggle.click();
        await expect(page.locator('[aria-label="Greek"] [lang="grc-Latn"]')).toHaveCount(0);
        sawMatch = true;
      }
      for (const pair of ex.pairs) {
        const key = `${pair.itemType}:${pair.itemId}`;
        await page.locator(`[aria-label="Greek"] [data-key="${key}"]`).click();
        await page.locator(`[aria-label="Matches"] [data-key="${key}"]`).click();
      }
    } else if (ex.type === 'read-greek') {
      if (ex.prompt === 'How do you read this word?') {
        // The reading is the answer: no help on offer.
        await expect(toggle).toHaveCount(0);
      } else {
        await expect(translit).toHaveCount(0);
        await toggle.click();
        await expect(translit).toHaveCount(1);
        await expect(toggle).toHaveAttribute('aria-pressed', 'true');
        await toggle.click();
        await expect(translit).toHaveCount(0);
        await page.getByRole('button', { name: ex.answers[0], exact: true }).click();
        // Once answered, the transliteration is shown anyway.
        await expect(translit).toHaveCount(1);
        // And the feedback recaps the word: Greek, reading, meaning.
        await expect(page.locator('.feedback .recap [lang="grc-Latn"]')).toHaveCount(1);
        await page.getByRole('button', { name: 'Continue' }).click();
        return;
      }
      await page.getByRole('button', { name: ex.answers[0], exact: true }).click();
    }
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  throw new Error('no meaning exercise found');
});

test('a word left alone fades, and touch and hold reads it whole', async ({ page }) => {
  const T0 = Date.UTC(2027, 0, 1, 8);
  await page.clock.install({ time: T0 });
  await playAlphabet(page);

  // A day and a half later (τ = 1 day after one review): vitality ≈ 22%, faint, letters lost.
  await page.clock.setSystemTime(T0 + 36 * 3_600_000);
  await page.goto('/words/');
  const omega = page.locator('li[data-key="letter:omega"]');
  await expect(omega).toContainText('Faint');
  await expect(omega).toContainText(/reviewed (yesterday|2 days ago)/);
  const word = omega.locator('.fading-word');
  await expect(word).toHaveClass(/fade-lost/);
  await expect(word).toHaveAttribute('aria-label', /^Ω ω, faded/);
  await expect(word.locator('.glyph-lost')).toHaveCount(1);

  await word.hover();
  await page.mouse.down();
  await expect(word).toHaveAttribute('aria-pressed', 'true');
  await expect(word).toHaveText('Ω ω');
  await page.mouse.up();
  await expect(word).toHaveAttribute('aria-pressed', 'false');

  // Keyboard: Enter toggles.
  await word.focus();
  await page.keyboard.press('Enter');
  await expect(word).toHaveAttribute('aria-pressed', 'true');
});

test('review: the faintest items first, then they are alive again', async ({ page }) => {
  const T0 = Date.UTC(2027, 0, 1, 8);
  await page.clock.install({ time: T0 });

  // Nothing met yet.
  await page.goto('/review/');
  await expect(page.getByText('You have not met any words yet.')).toBeVisible();

  await playAlphabet(page);
  await page.goto('/review/');
  await expect(page.getByRole('heading', { name: 'Nothing is fading' })).toBeVisible();

  // A day and a half later all 24 letters are fading: the word list offers a session of 10.
  await page.clock.setSystemTime(T0 + 36 * 3_600_000);
  await page.goto('/words/');
  await page.getByTestId('review-cta').getByRole('link', { name: 'Review 10' }).click();
  await expect(page).toHaveURL(/\/review\/$/);

  const sound = new Map(content.letters.map((l) => [l.lower, l.translit]));
  for (let i = 0; i < 10; i++) {
    // Every question has the same prompt: wait for the counter to move on.
    await expect(page.locator('.progress-count')).toHaveText(`${i + 1}/10`);
    await expect(page.getByText('Which sound is this letter?', { exact: true })).toBeVisible();
    const shown = (await page.locator('section.lesson [lang="grc"]').first().textContent()) ?? '';
    await page.getByRole('button', { name: sound.get(shown.trim()), exact: true }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  await expect(page.getByRole('heading', { name: 'Review, complete' })).toBeVisible();
  await expect(page.getByText('10 of 10 answers right', { exact: false })).toBeVisible();

  await page.goto('/words/');
  await expect(page.locator('.words li', { hasText: 'Vivid' })).toHaveCount(10);
  await expect(page.getByTestId('review-cta')).toContainText('14 items are fading');
});

test('lessons fade with their words, ask to be reviewed, and reading keeps letters alive', async ({
  page,
}) => {
  const T0 = Date.UTC(2027, 0, 1, 8);
  await page.clock.install({ time: T0 });
  await playAlphabet(page);
  await page.goto('/learn/');
  const row = page.locator('.lessons li').first();
  await expect(row).toContainText('Done');
  await expect(page.getByTestId('review-first')).toHaveCount(0);

  // A day and a half later the alphabet is fading: the list invites a review, never a lock.
  await page.clock.setSystemTime(T0 + 36 * 3_600_000);
  await page.goto('/learn/');
  await expect(row).toHaveClass(/lesson-faint|lesson-fading/);
  await expect(row).toContainText('24 letters · faint');
  const invite = page.getByTestId('review-first');
  await expect(invite).toContainText('Before going on: The alphabet is fading');
  await expect(invite.getByRole('link', { name: 'or go on with lesson 2' })).toBeVisible();

  // The next lesson suggests it too, and can still be started.
  await page.goto('/learn/first-words/');
  await expect(page.getByTestId('review-first')).toContainText('The alphabet is fading');
  await expect(page.getByRole('button', { name: 'Start the lesson' })).toBeEnabled();

  // The lesson's review link: a session of that lesson's items only.
  await page.goto('/learn/');
  await row.getByRole('link', { name: 'Review The alphabet' }).click();
  await expect(page).toHaveURL(/\/review\/\?lesson=alphabet$/);
  await expect(page.locator('.progress-count')).toHaveText('1/10');
  const sound = new Map(content.letters.map((l) => [l.lower, l.translit]));
  for (let i = 0; i < 10; i++) {
    await expect(page.locator('.progress-count')).toHaveText(`${i + 1}/10`);
    await expect(page.getByText('Which sound is this letter?', { exact: true })).toBeVisible();
    const shown = (await page.locator('section.lesson [lang="grc"]').first().textContent()) ?? '';
    await page.getByRole('button', { name: sound.get(shown.trim()), exact: true }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  await expect(
    page.getByRole('heading', { name: 'Review · The alphabet, complete' }),
  ).toBeVisible();

  // Reading the words of lesson 2 brings back the letters they are written with:
  // take one the review above left fading (it reviewed 10 of the 24).
  const inWords = ['omicron', 'eta', 'tau', 'kappa', 'alpha', 'iota', 'lambda', 'gamma'].concat([
    'sigma',
    'nu',
    'theta',
    'rho',
    'omega',
    'pi',
    'phi',
    'epsilon',
  ]);
  await page.goto('/words/');
  let fading = '';
  for (const id of inWords) {
    const text = (await page.locator(`.words li[data-key="letter:${id}"]`).textContent()) ?? '';
    if (!text.includes('Vivid')) {
      fading = id;
      break;
    }
  }
  expect(fading).not.toBe('');
  await playLesson(page, 'first-words');
  await page.goto('/words/');
  await expect(page.locator(`.words li[data-key="letter:${fading}"]`)).toContainText('Vivid');
});

test('the oracle: a chapter after review, read, and kept', async ({ page }) => {
  // Before its lesson the first chapter waits.
  await page.goto('/oracle/');
  await expect(page.getByTestId('oracle-current')).toContainText(
    'It opens when you have finished lesson 2, “First words”.',
  );
  await expect(page.getByText('Nothing yet: each chapter leaves a gift here')).toBeVisible();

  // After lesson 2 the review offers the first chapter and opens it straight away.
  await playAlphabet(page);
  await playLesson(page, 'first-words');
  await page.goto('/review/');
  await page.getByTestId('oracle-callout').getByRole('link', { name: 'Go to the oracle' }).click();
  await expect(page).toHaveURL(/\/oracle\/$/);
  await expect(page.getByRole('heading', { name: 'Rain at Lebadeia' })).toBeVisible();
  const sentence = page.getByTestId('oracle-sentence');
  await expect(sentence).toContainText('Tap a word if you do not remember it');

  // A wrong choice is a detour; back at the doors, the word that decides is explained.
  await page.getByRole('button', { name: 'The one with the hay' }).click();
  await expect(page.getByRole('heading', { name: "Someone's bed" })).toBeVisible();
  await page.getByRole('button', { name: 'Go back and read again' }).click();
  await expect(sentence).toContainText('οἶκος: house');

  // The right one goes on, and shows what the sentence means.
  await page.getByRole('button', { name: 'The one that smells of soup' }).click();
  await expect(page.getByText('“The house.”')).toBeVisible();
  await page.getByRole('button', { name: 'Go on' }).click();
  await sentence.getByRole('button', { name: 'ἄνθρωπος' }).click();
  await expect(sentence).toContainText('ἄνθρωπος: human being');
  await page.getByRole('button', { name: 'You share it with the horse' }).click();
  await page.getByRole('button', { name: 'Go on' }).click();

  // The last question is answered in Greek; the answer decides the gift.
  await page.getByRole('button', { name: 'φίλος.' }).click();
  await expect(page.getByText('“A friend.”')).toBeVisible();
  await expect(page.locator('.offering')).toContainText('A honey cake');
  await page.getByRole('button', { name: 'Back to the cave' }).last().click();

  // Kept across visits; the next chapter waits for its lesson, and the first can be read again.
  await page.reload();
  await expect(page.locator('.gifts li')).toHaveCount(1);
  await expect(page.locator('.oracle-chapters')).toContainText('Gifts found: 1 of 3');
  await expect(page.getByTestId('oracle-current')).toContainText(
    'It opens when you have finished lesson 4',
  );
  await page.getByRole('button', { name: 'Read again' }).click();
  await expect(page.getByRole('heading', { name: 'Rain at Lebadeia' })).toBeVisible();
  await page.goto('/review/');
  await expect(page.getByTestId('oracle-callout')).toHaveCount(0);
});

test('the transliteration recedes once the letters are known, and comes back on request', async ({
  page,
}) => {
  // A beginner sees it unasked.
  await page.goto('/learn/first-words/');
  const words = page.getByRole('list', { name: 'Words in this lesson' });
  await expect(words.locator('li').first()).toContainText('ho');
  await expect(words.getByTestId('translit-reveal')).toHaveCount(0);

  // After the alphabet every letter is alive: the words show a lacuna instead.
  await playAlphabet(page);
  await page.goto('/learn/first-words/');
  const reveal = words.getByTestId('translit-reveal');
  await expect(reveal.first()).toBeVisible();
  const n = await reveal.count();
  expect(n).toBeGreaterThan(0);
  await reveal.first().click();
  await expect(reveal).toHaveCount(n - 1);
  await expect(words.locator('li').first().locator('.translit')).toBeVisible();
});

test('offline: a lesson opened once works without a connection', async ({ page, context }) => {
  const world = content.lessons.find((l) => l.id === 'the-world');
  if (!world) throw new Error('the-world lesson missing');
  await page.goto('/learn/the-world/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  // The first visit came before the service worker: open the page again so it is saved.
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: world.title, level: 1 })).toBeVisible();
  await expect(page.getByTestId('offline-notice')).toBeVisible();

  // The lesson plays: the first exercise is a match.
  await page.getByRole('button', { name: 'Start the lesson' }).click();
  const first = world.exercises[0];
  if (first?.type !== 'match') throw new Error('expected a match first');
  for (const pair of first.pairs) {
    const key = `${pair.itemType}:${pair.itemId}`;
    await page.locator(`[aria-label="Greek"] [data-key="${key}"]`).click();
    await page.locator(`[aria-label="Matches"] [data-key="${key}"]`).click();
  }
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('.progress-count')).toHaveText(`2/${world.exercises.length}`);

  // Pages saved at install open too; a page never opened says so.
  await page.goto('/it/learn/');
  await expect(page.getByRole('heading', { name: 'Lezioni', level: 1 })).toBeVisible();
  await page.goto('/learn/memory/');
  await expect(page.getByRole('heading', { name: 'You are offline' })).toBeVisible();

  await context.setOffline(false);
  await page.goto('/learn/');
  await expect(page.getByTestId('offline-notice')).toBeHidden();
});

test('installable: each language links its manifest, and the icons exist', async ({
  page,
  request,
}) => {
  for (const [path, manifest, start] of [
    ['/learn/', '/manifest.json', '/learn/'],
    ['/it/learn/', '/it/manifest.json', '/it/learn/'],
  ] as const) {
    await page.goto(path);
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', manifest);
    const m = (await (await request.get(manifest)).json()) as {
      start_url: string;
      display: string;
      icons: { src: string; purpose: string }[];
    };
    expect(m.start_url).toBe(start);
    expect(m.display).toBe('standalone');
    expect(m.icons.some((i) => i.purpose === 'maskable')).toBe(true);
    for (const icon of m.icons) expect((await request.get(icon.src)).ok()).toBe(true);
  }
  expect((await request.get('/sw.js')).ok()).toBe(true);
});

test('grammar: parse a form, complete an ending, and the pattern joins your words', async ({
  page,
}) => {
  const lesson = content.lessons.find((l) => l.id === 'the-merchant');
  if (!lesson) throw new Error('lesson the-merchant missing');
  const labels: Record<string, string> = {
    case: 'Case',
    number: 'Number',
    person: 'Person',
    '1': '1st person',
    '3': '3rd person',
    nom: 'nominative',
    acc: 'accusative',
    sg: 'singular',
    pl: 'plural',
  };
  await page.goto(`/learn/${lesson.id}/`);
  // The intro shows the pattern's table, even before the player starts.
  await expect(page.getByRole('heading', { name: 'Second declension, masculine' })).toBeVisible();
  await expect(page.locator('.pattern-table td', { hasText: 'τοὺς λόγους' })).toBeVisible();
  await page.getByRole('button', { name: 'Start the lesson' }).click();

  const total = lesson.exercises.length;
  let parsed = 0;
  let filled = 0;
  for (const [i, ex] of lesson.exercises.entries()) {
    await expect(page.locator('.progress-count')).toHaveText(`${i + 1}/${total}`);
    await expect(page.getByText(ex.prompt, { exact: true })).toBeVisible();
    if (ex.type === 'match') {
      for (const pair of ex.pairs) {
        const key = `${pair.itemType}:${pair.itemId}`;
        await page.locator(`[aria-label="Greek"] [data-key="${key}"]`).click();
        await page.locator(`[aria-label="Matches"] [data-key="${key}"]`).click();
      }
    } else if (ex.type === 'read-greek') {
      await page.getByRole('button', { name: ex.answers[0], exact: true }).click();
    } else if (ex.type === 'parse') {
      const check = page.getByRole('button', { name: 'Check' });
      await expect(check).toBeDisabled();
      for (const [dimension, value] of Object.entries(ex.answer)) {
        await page
          .getByRole('group', { name: labels[dimension] })
          .getByRole('button', { name: labels[value], exact: true })
          .click();
      }
      await check.click();
      await expect(page.locator('.feedback .verdict')).toHaveText('Right.');
      parsed++;
    } else if (ex.type === 'fill-ending') {
      const ending = ex.text.match(/\[\[(.+?)\]\]/)?.[1];
      await page.getByRole('button', { name: `-${ending}`, exact: true }).click();
      await expect(page.locator('.feedback .verdict')).toHaveText('Right.');
      if (ex.translation)
        await expect(page.locator('.feedback .recap')).toContainText(ex.translation);
      filled++;
    }
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  expect(parsed).toBeGreaterThan(0);
  expect(filled).toBeGreaterThan(0);
  // Every answer right (the score counts each item an exercise reviews).
  await expect(page.getByText(/^(\d+) of \1 answers right/)).toBeVisible();

  await page.goto('/words/');
  // Both patterns of the lesson: the nouns and the verbs.
  await page.getByRole('button', { name: 'Grammar · 2' }).click();
  await expect(page.locator('.words li')).toHaveCount(2);
  await expect(page.locator('.words')).toContainText('Second declension, masculine');
  await expect(page.locator('.words')).toContainText('The present: he, she, they');
});

test('inflect: write a form on the Greek keys or a keyboard, accents not needed', async ({
  page,
}) => {
  const lesson = content.lessons.find((l) => l.id === 'the-workshop');
  if (!lesson) throw new Error('lesson the-workshop missing');
  await page.goto(`/learn/${lesson.id}/`);
  await page.getByRole('button', { name: 'Start the lesson' }).click();
  let written = 0;
  for (const ex of lesson.exercises) {
    await expect(page.getByText(ex.prompt, { exact: true })).toBeVisible();
    if (ex.type === 'match') {
      for (const pair of ex.pairs) {
        const key = `${pair.itemType}:${pair.itemId}`;
        await page.locator(`[data-column="greek"] [data-key="${key}"]`).click();
        await page.locator(`[data-column="matches"] [data-key="${key}"]`).click();
      }
    } else if (ex.type === 'read-greek') {
      await page.getByRole('button', { name: ex.answers[0], exact: true }).click();
    } else if (ex.type === 'fill-ending') {
      const ending = ex.text.match(/\[\[(.+?)\]\]/)?.[1];
      await page.getByRole('button', { name: `-${ending}`, exact: true }).click();
    } else if (ex.type === 'parse') {
      // Any answer will do here: the parse exercise has its own test.
      for (const row of await page.locator('.parse-choices').all()) {
        await row.getByRole('button').first().click();
      }
      await page.getByRole('button', { name: 'Check' }).click();
    } else if (ex.type === 'inflect') {
      const field = page.getByLabel('The form');
      const check = page.getByRole('button', { name: 'Check' });
      await expect(field).toBeFocused();
      await expect(check).toBeDisabled();
      if (written === 0) {
        await expect(page.locator('.inflect-ask')).toHaveText('nominative plural feminine');
        const keys = page.getByRole('group', { name: 'Greek letters' });
        for (const k of 'καλασ') await keys.getByRole('button', { name: k, exact: true }).click();
        await expect(field).toHaveValue('καλας');
        await keys.getByRole('button', { name: 'Delete' }).click();
        await keys.getByRole('button', { name: 'ι', exact: true }).click();
        await expect(field).toHaveValue('καλαι');
        await check.click();
        await expect(page.locator('.feedback .verdict')).toHaveText('Right.');
        await expect(page.locator('.feedback .recap')).toContainText('καλαί');
      } else {
        // The Latin alphabet cannot be checked; a wrong form shows the right one.
        await field.fill('dikaian');
        await expect(check).toBeDisabled();
        await field.fill('δικαιην');
        await field.press('Enter');
        await expect(page.locator('.feedback .verdict')).toHaveText('Not quite: δικαίαν');
      }
      written++;
    }
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  expect(written).toBe(2);
  await expect(page.getByRole('heading', { name: /complete$/ })).toBeVisible();
});

test('practice: optional, unnumbered, offered in the list and after its lesson', async ({
  page,
}) => {
  const practice = content.practices.find((p) => p.id === 'practice-genitive');
  const after = content.lessons.find((l) => l.id === practice?.after);
  if (!practice || !after) throw new Error('practice-genitive missing');
  await page.goto('/learn/');
  // It follows its lesson, and the next lesson to do is still a numbered one.
  await expect(page.locator('.lessons li.practice')).toHaveCount(content.practices.length);
  await expect(
    page.locator('.lessons li', { hasText: `${after.order}. ${after.title}` }).locator('+ li'),
  ).toHaveText(`${practice.title}Optional practice`);
  await page.getByRole('link', { name: practice.title }).click();
  await expect(page).toHaveURL(new RegExp(`/learn/${practice.id}/$`));
  await expect(page.getByText(`Optional practice after lesson ${after.order}`)).toBeVisible();
  await page.getByRole('button', { name: 'Start the practice' }).click();
  await expect(page.locator('.progress-count')).toHaveText(`1/${practice.exercises.length}`);
});
