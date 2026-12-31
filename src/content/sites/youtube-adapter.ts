import type { SiteAdapter } from "./site-adapter";

const COMMENT_SELECTOR = "ytd-comment-view-model, ytd-comment-renderer";
const COMMENT_TEXT_SELECTOR = "#content-text";
const COMMENT_CONTENT_SELECTOR = "#expander";

export const youtubeAdapter: SiteAdapter = {
  commentSelector: COMMENT_SELECTOR,
  findCommentText: (comment) => comment.querySelector(COMMENT_TEXT_SELECTOR)?.textContent?.trim(),
  findCommentContent: (comment) =>
    comment.querySelector<HTMLElement>(COMMENT_CONTENT_SELECTOR) ??
    comment.querySelector<HTMLElement>(COMMENT_TEXT_SELECTOR),
};
