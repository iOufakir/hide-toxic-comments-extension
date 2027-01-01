export interface SiteAdapter {
  readonly commentSelector: string;
  findCommentText(comment: Element): string | undefined;
  findCommentContent(comment: Element): HTMLElement | null;
}
