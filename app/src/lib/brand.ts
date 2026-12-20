/**
 * This deployment's own name in place of "OpenBot", everywhere a person reads it.
 *
 * Kept as one small module on the `kogni-brand` branch, so an upstream update merges without
 * touching a thousand files: it rewrites what is on screen (text, the tab title, tooltips, labels
 * and placeholders), including words the server and the Bot send, and leaves alone what a person
 * types, code, and anything that is an address or an identifier rather than prose.
 */

export const BRAND_NAME = "Kogni";

/**
 * Whether the app offers CopilotKit's paid OpenBot for Business (its dialog, the Calendly booking,
 * the onboarding step, the menu entry and the in-page links). This deployment is not theirs to sell.
 */
export const SHOW_COPILOTKIT_UPSELL = false;

/**
 * Who this deployment points people to for help taking it further, in the menu entry where
 * CopilotKit's offer was: a short dialog and the partner's own booking page.
 */
/** Off until CloudTern approves its name here in writing. */
export const SHOW_PARTNER = false;

export const PARTNER = {
  name: "CloudTern",
  label: "Work with CloudTern",
  title: "Bring a private AI workspace to your team",
  line: "CloudTern helps teams plan and run AI on their own terms: private models, agents wired to the tools you already use, and the guardrails to put it in front of real work. Book a call with an AI transformation lead.",
  bookingUrl: "https://calendly.com/cloudtern/ai-transformation-leader",
} as const;

/**
 * A standalone "OpenBot": not CopilotKit's other products and licences ("OpenBot Desktop",
 * "OpenBot Cloud", "OpenBot for Business", "OpenBot license"), whose names stay theirs.
 */
const WORD =
  /\bOpenBot\b(?!\s+(?:Desktop|Cloud|Mobile|Recorder|for Business|licen[cs]e|Pro|Enterprise)\b)/g;

/** Elements whose text is not prose to rename: code, what a person types, scripts and styles. */
const SKIP =
  "script, style, noscript, textarea, input, code, pre, kbd, samp, a, [data-brand-keep], [contenteditable=''], [contenteditable='true']";

const ATTRIBUTES = [
  "title",
  "aria-label",
  "aria-description",
  "placeholder",
  "alt",
];

function rename(text: string): string {
  return text.replace(WORD, BRAND_NAME);
}

/** The trademark sign BrandName draws after "OpenBot" does not belong after this name. */
function dropTrademark(element: Element): void {
  const marks = element.matches("sup[data-slot='trademark']")
    ? [element]
    : element.querySelectorAll("sup[data-slot='trademark']");
  for (const mark of marks) {
    const before =
      mark.previousSibling?.textContent ??
      mark.parentElement?.textContent ??
      "";
    if (before.trimEnd().endsWith(BRAND_NAME))
      (mark as HTMLElement).hidden = true;
  }
}

function skipped(node: Node): boolean {
  const element =
    node.nodeType === Node.ELEMENT_NODE
      ? (node as Element)
      : node.parentElement;
  return !element || Boolean(element.closest(SKIP));
}

/** CopilotKit's other names, as the words that follow "OpenBot" in them. */
const THEIRS =
  /^\s+(?:Desktop|Cloud|Mobile|Recorder|for Business|licen[cs]e|Pro|Enterprise)\b/;

/**
 * The text drawn right after a node, past a trademark sign: BrandName draws "OpenBot", the sign and
 * " for Business" as separate pieces, so the words that make it theirs are not in the node itself.
 */
function textAfter(node: Node): string {
  let text = "";
  for (
    let next = node.nextSibling;
    next && text.length < 40;
    next = next.nextSibling
  ) {
    if (next instanceof Element && next.matches("sup[data-slot='trademark']"))
      continue;
    text += next.textContent ?? "";
  }
  if (
    !text &&
    node.parentElement &&
    node.parentElement.childNodes.length <= 2
  ) {
    // "OpenBot" alone in its own span: look past the span.
    return textAfter(node.parentElement);
  }
  return text;
}

function renameText(node: Text): void {
  const value = node.nodeValue;
  if (!value?.includes("OpenBot") || skipped(node)) return;
  let renamed = rename(value);
  // A name that ends this node may be the start of one of theirs, finished in the next node.
  if (/\bOpenBot\s*$/.test(value) && THEIRS.test(textAfter(node))) {
    renamed = renamed.replace(new RegExp(`${BRAND_NAME}(\\s*)$`), "OpenBot$1");
  }
  if (renamed !== value) node.nodeValue = renamed;
}

function renameAttributes(element: Element): void {
  if (element.closest(SKIP)) return;
  for (const name of ATTRIBUTES) {
    const value = element.getAttribute(name);
    if (value?.includes("OpenBot")) {
      const renamed = rename(value);
      if (renamed !== value) element.setAttribute(name, renamed);
    }
  }
}

function renameTree(root: Node): void {
  if (root.nodeType === Node.TEXT_NODE) {
    renameText(root as Text);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const element = root as Element;
  renameAttributes(element);
  for (const child of element.querySelectorAll(
    ATTRIBUTES.map((a) => `[${a}*="OpenBot"]`).join(","),
  )) {
    renameAttributes(child);
  }
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    renameText(text as Text);
  }
  dropTrademark(element);
}

/** Starts renaming: what is on the page now, and everything drawn or changed after. */
export function brandThePage(): void {
  if (
    typeof document === "undefined" ||
    typeof MutationObserver === "undefined"
  )
    return;
  renameTree(document.documentElement);
  new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "characterData") {
        renameText(record.target as Text);
        const parent = (record.target as Text).parentElement;
        if (parent) dropTrademark(parent);
      } else if (record.type === "attributes") {
        renameAttributes(record.target as Element);
      } else {
        for (const node of record.addedNodes) renameTree(node);
      }
    }
  }).observe(document.documentElement, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATTRIBUTES,
  });
}
