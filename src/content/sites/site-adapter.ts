export interface SiteAdapter {
  readonly commentSelector: string;
  findCommentBody(comment: Element): HTMLElement | null;
}
