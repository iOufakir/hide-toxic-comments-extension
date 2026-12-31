import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CommentModerator, REVEAL_BUTTON_CLASS, STATE_ATTRIBUTE, type ScoreComments } from "../src/content/comment-moderator";
import { youtubeAdapter } from "../src/content/sites/youtube-adapter";

const FIXTURE = readFileSync(join(import.meta.dirname, "fixtures", "youtube-comments.html"), "utf8");
const TOXIC_WORD = "idiot";
const TOXIC_SCORE = 0.97;
const NEUTRAL_SCORE = 0.02;

class ImmediatelyVisibleObserver {
  constructor(private readonly callback: IntersectionObserverCallback) {}
  observe(target: Element): void {
    queueMicrotask(() => this.callback([{ target, isIntersecting: true } as IntersectionObserverEntry], this as never));
  }
  unobserve(): void {}
  disconnect(): void {}
}

const scoreByKeyword: ScoreComments = async (texts) =>
  texts.map((text) => (text.includes(TOXIC_WORD) ? TOXIC_SCORE : NEUTRAL_SCORE));

function commentBodies(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>("#content-text")];
}

function stateOf(body: HTMLElement): string | null {
  return body.getAttribute(STATE_ATTRIBUTE);
}

function revealButtons(): HTMLButtonElement[] {
  return [...document.querySelectorAll<HTMLButtonElement>(`.${REVEAL_BUTTON_CLASS}`)];
}

function startModerator(scoreComments: ScoreComments): CommentModerator {
  const moderator = new CommentModerator(youtubeAdapter, scoreComments);
  moderator.scan();
  return moderator;
}

describe("CommentModerator on YouTube comments", () => {
  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", ImmediatelyVisibleObserver);
    document.body.innerHTML = FIXTURE;
  });

  it("hides toxic comments, keeps neutral ones visible and skips empty comments", async () => {
    // Given
    const [neutral, toxic, empty] = commentBodies();

    // When
    startModerator(scoreByKeyword);

    // Then
    await vi.waitFor(() => expect(stateOf(toxic)).toBe("hidden"));
    expect(stateOf(neutral)).toBe("safe");
    expect(stateOf(empty)).toBeNull();
    expect(revealButtons()).toHaveLength(1);
  });

  it("reveals a hidden comment when the user clicks the reveal button", async () => {
    // Given
    const [, toxic] = commentBodies();
    startModerator(scoreByKeyword);
    await vi.waitFor(() => expect(revealButtons()).toHaveLength(1));

    // When
    revealButtons()[0].click();

    // Then
    expect(stateOf(toxic)).toBe("revealed");
    expect(revealButtons()).toHaveLength(0);
  });

  it("unblurs comments when the model fails instead of hiding everything", async () => {
    // Given
    const failingModel: ScoreComments = () => Promise.reject(new Error("model unavailable"));
    vi.spyOn(console, "warn").mockImplementation(() => {});

    // When
    startModerator(failingModel);

    // Then
    await vi.waitFor(() => expect(commentBodies().slice(0, 2).map(stateOf)).toEqual(["failed", "failed"]));
    expect(revealButtons()).toHaveLength(0);
  });

  it("checks a reused comment element again when YouTube replaces its text", async () => {
    // Given
    const [, toxic] = commentBodies();
    const moderator = startModerator(scoreByKeyword);
    await vi.waitFor(() => expect(stateOf(toxic)).toBe("hidden"));

    // When
    toxic.textContent = "Lovely song";
    moderator.scan();

    // Then
    await vi.waitFor(() => expect(stateOf(toxic)).toBe("safe"));
    expect(revealButtons()).toHaveLength(0);
  });
});
