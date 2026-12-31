import { COMMENTS_PER_REQUEST, TOXICITY_THRESHOLD } from "../shared/config";
import { createHiddenCommentNotice, type NoticeLabels } from "./hidden-comment-notice";
import type { SiteAdapter } from "./sites/site-adapter";

export const STATE_ATTRIBUTE = "data-peaceful-state";
const SCAN_DELAY_MS = 150;
const VISIBILITY_MARGIN = "800px";

export type CommentState = "pending" | "safe" | "hidden" | "revealed" | "failed";
export type ScoreComments = (texts: string[]) => Promise<number[]>;

export class CommentModerator {
  private readonly checkedTexts = new WeakMap<HTMLElement, string>();
  private readonly notices = new WeakMap<HTMLElement, HTMLElement>();
  private readonly queue = new Map<HTMLElement, string>();
  private readonly visibility = new IntersectionObserver((entries) => this.onVisibilityChange(entries), {
    rootMargin: VISIBILITY_MARGIN,
  });
  private scanTimer: ReturnType<typeof setTimeout> | null = null;
  private flushing = false;

  constructor(
    private readonly site: SiteAdapter,
    private readonly scoreComments: ScoreComments,
    private readonly noticeLabels: NoticeLabels,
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
    const content = this.site.findCommentContent(comment);
    const text = this.site.findCommentText(comment);
    if (!content || !text || this.checkedTexts.get(content) === text) {
      return;
    }
    this.checkedTexts.set(content, text);
    this.removeNotice(content);
    this.setState(content, "pending");
    this.visibility.observe(content);
  }

  private onVisibilityChange(entries: IntersectionObserverEntry[]): void {
    entries.filter((entry) => entry.isIntersecting).forEach(({ target }) => this.enqueue(target as HTMLElement));
    void this.flush();
  }

  private enqueue(content: HTMLElement): void {
    this.visibility.unobserve(content);
    const text = this.checkedTexts.get(content);
    if (text) {
      this.queue.set(content, text);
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
    batch.forEach(([content]) => this.queue.delete(content));
    return batch;
  }

  private async classify(batch: [HTMLElement, string][]): Promise<void> {
    try {
      const scores = await this.scoreComments(batch.map(([, text]) => text));
      batch.forEach(([content, text], index) => this.applyScore(content, text, scores[index]));
    } catch (error) {
      console.warn("Peaceful Comments could not check comments", error);
      batch.forEach(([content, text]) => this.applyFailure(content, text));
    }
  }

  private applyScore(content: HTMLElement, text: string, score: number): void {
    if (!this.isCurrent(content, text)) {
      return;
    }
    if (score >= TOXICITY_THRESHOLD) {
      this.hide(content);
    } else {
      this.setState(content, "safe");
    }
  }

  private applyFailure(content: HTMLElement, text: string): void {
    if (this.isCurrent(content, text)) {
      this.setState(content, "failed");
    }
  }

  private isCurrent(content: HTMLElement, text: string): boolean {
    return this.checkedTexts.get(content) === text;
  }

  private hide(content: HTMLElement): void {
    this.setState(content, "hidden");
    const notice = createHiddenCommentNotice(this.noticeLabels, () => this.reveal(content));
    content.after(notice);
    this.notices.set(content, notice);
  }

  private reveal(content: HTMLElement): void {
    this.setState(content, "revealed");
    this.removeNotice(content);
  }

  private removeNotice(content: HTMLElement): void {
    this.notices.get(content)?.remove();
    this.notices.delete(content);
  }

  private setState(content: HTMLElement, state: CommentState): void {
    content.setAttribute(STATE_ATTRIBUTE, state);
  }
}
