import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CommentModerator, type DetectAbuse, STATE_ATTRIBUTE } from "../src/content/comment-moderator";
import { NOTICE_CLASS, SHOW_BUTTON_CLASS } from "../src/content/hidden-comment-notice";
import { youtubeAdapter } from "../src/content/sites/youtube-adapter";

const FIXTURE = readFileSync(join(import.meta.dirname, "fixtures", "youtube-comments.html"), "utf8");
const TOXIC_WORD = "idiot";
const NOTICE_LABELS = { reason: "Hidden: may be offensive", show: "Show" };

class ImmediatelyVisibleObserver {
  constructor(private readonly callback: IntersectionObserverCallback) {}
  observe(target: Element): void {
    queueMicrotask(() => this.callback([{ target, isIntersecting: true } as IntersectionObserverEntry], this as never));
  }
  unobserve(): void {}
  disconnect(): void {}
}

const detectByKeyword: DetectAbuse = async (texts) => texts.map((text) => text.includes(TOXIC_WORD));

const IMAGE_ATTACHMENT_SELECTOR = "ytw-comment-image-attachment-view-model";

function commentContents(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>("#expander")];
}

function commentText(content: HTMLElement): HTMLElement {
  return content.querySelector<HTMLElement>("#content-text")!;
}

function stateOf(element: HTMLElement): string | null {
  return element.getAttribute(STATE_ATTRIBUTE);
}

function notices(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(`.${NOTICE_CLASS}`)];
}

function showButtons(): HTMLButtonElement[] {
  return [...document.querySelectorAll<HTMLButtonElement>(`.${SHOW_BUTTON_CLASS}`)];
}

function startModerator(detectAbuse: DetectAbuse): CommentModerator {
  const moderator = new CommentModerator(youtubeAdapter, detectAbuse, NOTICE_LABELS);
  moderator.scan();
  return moderator;
}

describe("CommentModerator on YouTube comments", () => {
  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", ImmediatelyVisibleObserver);
    document.body.innerHTML = FIXTURE;
  });

  it("replaces toxic comments and their attachments with a notice, keeps neutral ones visible and skips empty comments", async () => {
    // Given
    const [neutral, toxic, empty] = commentContents();

    // When
    startModerator(detectByKeyword);

    // Then
    await vi.waitFor(() => expect(stateOf(toxic)).toBe("hidden"));
    expect(stateOf(neutral)).toBe("safe");
    expect(stateOf(empty)).toBeNull();
    expect(notices()).toHaveLength(1);
    expect(toxic.nextElementSibling).toBe(notices()[0]);
    expect(notices()[0].textContent).toContain(NOTICE_LABELS.reason);
    expect(toxic.querySelector(IMAGE_ATTACHMENT_SELECTOR)).not.toBeNull();
  });

  it("reveals a hidden comment when the user clicks show", async () => {
    // Given
    const [, toxic] = commentContents();
    startModerator(detectByKeyword);
    await vi.waitFor(() => expect(showButtons()).toHaveLength(1));

    // When
    showButtons()[0].click();

    // Then
    expect(stateOf(toxic)).toBe("revealed");
    expect(notices()).toHaveLength(0);
  });

  it("unblurs comments when the model fails instead of hiding everything", async () => {
    // Given
    const failingModel: DetectAbuse = () => Promise.reject(new Error("model unavailable"));
    vi.spyOn(console, "warn").mockImplementation(() => {});

    // When
    startModerator(failingModel);

    // Then
    await vi.waitFor(() => expect(commentContents().slice(0, 2).map(stateOf)).toEqual(["failed", "failed"]));
    expect(notices()).toHaveLength(0);
  });

  it("checks a reused comment element again when YouTube replaces its text", async () => {
    // Given
    const [, toxic] = commentContents();
    const moderator = startModerator(detectByKeyword);
    await vi.waitFor(() => expect(stateOf(toxic)).toBe("hidden"));

    // When
    commentText(toxic).textContent = "Lovely song";
    moderator.scan();

    // Then
    await vi.waitFor(() => expect(stateOf(toxic)).toBe("safe"));
    expect(notices()).toHaveLength(0);
  });
});
