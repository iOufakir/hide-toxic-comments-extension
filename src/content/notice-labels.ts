import type { NoticeLabels } from "./hidden-comment-notice";

const REASON_MESSAGE = "hiddenCommentReason";
const SHOW_MESSAGE = "showHiddenComment";

export function loadNoticeLabels(): NoticeLabels {
  return {
    reason: chrome.i18n.getMessage(REASON_MESSAGE),
    show: chrome.i18n.getMessage(SHOW_MESSAGE),
  };
}
