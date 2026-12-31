import type { SiteAdapter } from "./site-adapter";

const COMMENT_SELECTOR = "ytd-comment-view-model, ytd-comment-renderer";
const COMMENT_BODY_SELECTOR = "#content-text";

export const youtubeAdapter: SiteAdapter = {
  commentSelector: COMMENT_SELECTOR,
  findCommentBody: (comment) => comment.querySelector<HTMLElement>(COMMENT_BODY_SELECTOR),
};
