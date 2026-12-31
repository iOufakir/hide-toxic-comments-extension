import { COMMENTS_PER_REQUEST, TOXICITY_THRESHOLD } from "../shared/config";
import type { SiteAdapter } from "./sites/site-adapter";

export const STATE_ATTRIBUTE = "data-peaceful-state";
export const REVEAL_BUTTON_CLASS = "peaceful-reveal-button";
const REVEAL_BUTTON_LABEL = "Show hidden comment";
const SCAN_DELAY_MS = 150;
const VISIBILITY_MARGIN = "800px";

export type CommentState = "pending" | "safe" | "hidden" | "revealed" | "failed";
export type ScoreComments = (texts: string[]) => Promise<number[]>;

export class CommentModerator {
  private readonly checkedTexts = new WeakMap<HTMLElement, string>();
  private readonly revealButtons = new WeakMap<HTMLElement, HTMLButtonElement>();
  private readonly queue = new Map<HTMLElement, string>();
  private readonly visibility = new IntersectionObserver((entries) => this.onVisibilityChange(entries), {
    rootMargin: VISIBILITY_MARGIN,
  });
  private scanTimer: ReturnType<typeof setTimeout> | null = null;
  private flushing = false;

  constructor(
    private readonly site: SiteAdapter,
    private readonly scoreComments: ScoreComments,
    private readonly root: HTMLElement = document.documentElement,
  ) {}

  start(): void {
    this.scan();
    new MutationObserver(() => this.scheduleScan()).observe(this.root, { childList: true, subtree: true });
  }

  scan(): void {
    this.root.querySelectorAll(this.site.commentSelector).forEach((comment) => this.inspect(comment));
  }

  private scheduleScan(): void {
    if (this.scanTimer !== null) {
      return;
    }
    this.scanTimer = setTimeout(() => {
      this.scanTimer = null;
      this.scan();
    }, SCAN_DELAY_MS);
  }

  private inspect(comment: Element): void {
    const body = this.site.findCommentBody(comment);
    const text = body?.textContent?.trim();
    if (!body || !text || this.checkedTexts.get(body) === text) {
      return;
    }
    this.checkedTexts.set(body, text);
    this.removeRevealButton(body);
    this.setState(body, "pending");
    this.visibility.observe(body);
  }

  private onVisibilityChange(entries: IntersectionObserverEntry[]): void {
    entries.filter((entry) => entry.isIntersecting).forEach(({ target }) => this.enqueue(target as HTMLElement));
    void this.flush();
  }

  private enqueue(body: HTMLElement): void {
    this.visibility.unobserve(body);
    const text = this.checkedTexts.get(body);
    if (text) {
      this.queue.set(body, text);
    }
  }

  private async flush(): Promise<void> {
    if (this.flushing) {
      return;
    }
    this.flushing = true;
    try {
      while (this.queue.size > 0) {
        await this.classify(this.takeBatch());
      }
    } finally {
      this.flushing = false;
    }
  }

  private takeBatch(): [HTMLElement, string][] {
    const batch = [...this.queue].slice(0, COMMENTS_PER_REQUEST);
    batch.forEach(([body]) => this.queue.delete(body));
    return batch;
  }

  private async classify(batch: [HTMLElement, string][]): Promise<void> {
    try {
      const scores = await this.scoreComments(batch.map(([, text]) => text));
      batch.forEach(([body, text], index) => this.applyScore(body, text, scores[index]));
    } catch (error) {
      console.warn("Peaceful Comments could not check comments", error);
      batch.forEach(([body, text]) => this.applyFailure(body, text));
    }
  }

  private applyScore(body: HTMLElement, text: string, score: number): void {
    if (!this.isCurrent(body, text)) {
      return;
    }
    if (score >= TOXICITY_THRESHOLD) {
      this.hide(body);
    } else {
      this.setState(body, "safe");
    }
  }

  private applyFailure(body: HTMLElement, text: string): void {
    if (this.isCurrent(body, text)) {
      this.setState(body, "failed");
    }
  }

  private isCurrent(body: HTMLElement, text: string): boolean {
    return this.checkedTexts.get(body) === text;
  }

  private hide(body: HTMLElement): void {
    this.setState(body, "hidden");
    const button = createRevealButton(() => this.reveal(body));
    body.after(button);
    this.revealButtons.set(body, button);
  }

  private reveal(body: HTMLElement): void {
    this.setState(body, "revealed");
    this.removeRevealButton(body);
  }

  private removeRevealButton(body: HTMLElement): void {
    this.revealButtons.get(body)?.remove();
    this.revealButtons.delete(body);
  }

  private setState(body: HTMLElement, state: CommentState): void {
    body.setAttribute(STATE_ATTRIBUTE, state);
  }
}

function createRevealButton(onReveal: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = REVEAL_BUTTON_CLASS;
  button.textContent = REVEAL_BUTTON_LABEL;
  button.addEventListener("click", onReveal, { once: true });
  return button;
}
