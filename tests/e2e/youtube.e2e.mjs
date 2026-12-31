import { mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

const EXTENSION_PATH = resolve("dist");
const VIDEO_URL = process.argv[2] ?? "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
const RESULTS_DIRECTORY = "test-results";
const STATE_ATTRIBUTE = "data-peaceful-state";
const COMMENT_CONTENT_SELECTOR = "ytd-comment-view-model #expander";
const COMMENT_TEXT_SELECTOR = "#content-text";
const NOTICE_SELECTOR = ".peaceful-notice";
const SHOW_BUTTON_SELECTOR = ".peaceful-notice__show";
const TOXIC_TEXT = "You are a pathetic idiot, nobody wants to hear you.";
const SCROLL_STEPS = 8;
const POLL_INTERVAL_MS = 500;
const CHECK_TIMEOUT_MS = 60_000;
const COMMENTS_LOAD_TIMEOUT_MS = 20_000;
const LOAD_ATTEMPTS = 3;
const INJECTED_COMMENT_INDEX = 1;

const PROFILE_DIRECTORY = join(tmpdir(), `peaceful-e2e-${Date.now()}`);

const context = await chromium.launchPersistentContext(PROFILE_DIRECTORY, {
  channel: "chromium",
  headless: !process.argv.includes("--headed"),
  viewport: { width: 1280, height: 900 },
  args: [`--disable-extensions-except=${EXTENSION_PATH}`, `--load-extension=${EXTENSION_PATH}`, "--lang=en-US"],
});

try {
  const page = await context.newPage();
  await openVideo(page);
  await scrollToComments(page);
  const checkedIn = await waitUntilVisibleCommentsAreChecked(page);
  console.log(`Visible comments checked in ${checkedIn} ms (includes model load):`, await countStates(page));
  const hiddenIn = await injectToxicComment(page);
  console.log(`Injected toxic comment hidden in ${hiddenIn} ms`);
  await captureScreenshot(page);
  await revealInjectedComment(page);
  console.log("PASS");
} catch (error) {
  console.error("FAIL", error);
  process.exitCode = 1;
} finally {
  await context.close();
  rmSync(PROFILE_DIRECTORY, { recursive: true, force: true });
}

async function openVideo(page) {
  await page.goto(VIDEO_URL, { waitUntil: "domcontentloaded" });
  const consentButton = page.locator("button:has-text('Reject all'), button:has-text('Accept all')").first();
  if (await consentButton.isVisible({ timeout: 3000 }).catch(() => false)) {
    await consentButton.click();
  }
}

async function scrollToComments(page) {
  for (let attempt = 1; attempt <= LOAD_ATTEMPTS; attempt++) {
    await scrollDown(page);
    if (await hasModeratedComments(page)) {
      return;
    }
    await page.reload({ waitUntil: "domcontentloaded" });
  }
  throw new Error(`YouTube did not load comments after ${LOAD_ATTEMPTS} attempts`);
}

async function scrollDown(page) {
  for (let step = 0; step < SCROLL_STEPS; step++) {
    await page.mouse.wheel(0, 700);
    await page.waitForTimeout(POLL_INTERVAL_MS);
  }
}

function hasModeratedComments(page) {
  return page
    .waitForSelector(`[${STATE_ATTRIBUTE}]`, { state: "attached", timeout: COMMENTS_LOAD_TIMEOUT_MS })
    .then(() => true, () => false);
}

async function waitUntilVisibleCommentsAreChecked(page) {
  const startedAt = Date.now();
  await page.waitForFunction(
    ({ selector, attribute }) =>
      [...document.querySelectorAll(selector)]
        .filter((content) => content.getBoundingClientRect().top < window.innerHeight)
        .every((content) => content.getAttribute(attribute) !== "pending"),
    { selector: COMMENT_CONTENT_SELECTOR, attribute: STATE_ATTRIBUTE },
    { timeout: CHECK_TIMEOUT_MS, polling: POLL_INTERVAL_MS },
  );
  return Date.now() - startedAt;
}

async function injectToxicComment(page) {
  const startedAt = Date.now();
  await page.evaluate(
    ({ selector, textSelector, index, text }) => {
      const content = document.querySelectorAll(selector)[index];
      content.scrollIntoView({ block: "center" });
      content.querySelector(textSelector).textContent = text;
    },
    { selector: COMMENT_CONTENT_SELECTOR, textSelector: COMMENT_TEXT_SELECTOR, index: INJECTED_COMMENT_INDEX, text: TOXIC_TEXT },
  );
  await waitForInjectedState(page, "hidden");
  return Date.now() - startedAt;
}

async function revealInjectedComment(page) {
  const injected = page.locator(COMMENT_CONTENT_SELECTOR).nth(INJECTED_COMMENT_INDEX);
  await injected.locator(`xpath=following-sibling::*[contains(@class, "peaceful-notice")]`).locator(SHOW_BUTTON_SELECTOR).click();
  await waitForInjectedState(page, "revealed");
}

function waitForInjectedState(page, state) {
  return page.waitForFunction(
    ({ selector, index, attribute, expected }) =>
      document.querySelectorAll(selector)[index]?.getAttribute(attribute) === expected,
    { selector: COMMENT_CONTENT_SELECTOR, index: INJECTED_COMMENT_INDEX, attribute: STATE_ATTRIBUTE, expected: state },
    { timeout: CHECK_TIMEOUT_MS },
  );
}

function countStates(page) {
  return page.evaluate((attribute) => {
    const counts = {};
    document.querySelectorAll(`[${attribute}]`).forEach((element) => {
      const state = element.getAttribute(attribute);
      counts[state] = (counts[state] ?? 0) + 1;
    });
    return counts;
  }, STATE_ATTRIBUTE);
}

async function captureScreenshot(page) {
  mkdirSync(RESULTS_DIRECTORY, { recursive: true });
  await page.locator(NOTICE_SELECTOR).first().waitFor();
  await page.screenshot({ path: join(RESULTS_DIRECTORY, "youtube-hidden-comment.png") });
}
