export const NOTICE_CLASS = "peaceful-notice";
export const SHOW_BUTTON_CLASS = "peaceful-notice__show";
const ICON_CLASS = "peaceful-notice__icon";
const REASON_CLASS = "peaceful-notice__reason";
const SEPARATOR_CLASS = "peaceful-notice__separator";
const SEPARATOR = "·";
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const ICON_VIEW_BOX = "0 0 24 24";
const HIDDEN_EYE_ICON_PATH =
  "M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z";

export interface NoticeLabels {
  reason: string;
  show: string;
}

export function createHiddenCommentNotice(labels: NoticeLabels, onShow: () => void): HTMLElement {
  const notice = document.createElement("div");
  notice.className = NOTICE_CLASS;
  notice.append(createIcon(), createText(REASON_CLASS, labels.reason), createSeparator(), createShowButton(labels.show, onShow));
  return notice;
}

function createIcon(): SVGSVGElement {
  const icon = document.createElementNS(SVG_NAMESPACE, "svg");
  icon.setAttribute("class", ICON_CLASS);
  icon.setAttribute("viewBox", ICON_VIEW_BOX);
  icon.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG_NAMESPACE, "path");
  path.setAttribute("d", HIDDEN_EYE_ICON_PATH);
  icon.append(path);
  return icon;
}

function createText(className: string, text: string): HTMLSpanElement {
  const span = document.createElement("span");
  span.className = className;
  span.textContent = text;
  return span;
}

function createSeparator(): HTMLSpanElement {
  const separator = createText(SEPARATOR_CLASS, SEPARATOR);
  separator.setAttribute("aria-hidden", "true");
  return separator;
}

function createShowButton(label: string, onShow: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = SHOW_BUTTON_CLASS;
  button.textContent = label;
  button.addEventListener("click", onShow, { once: true });
  return button;
}
