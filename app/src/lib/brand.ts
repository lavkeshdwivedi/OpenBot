/**
 * This deployment's own name in place of "OpenBot", everywhere a person reads it.
 *
 * Kept as one small module on the `kogni-brand` branch, so an upstream update merges without
 * touching a thousand files: it rewrites what is on screen (text, the tab title, tooltips, labels
 * and placeholders), including words the server and the Bot send, and leaves alone what a person
 * types, code, and anything that is an address or an identifier rather than prose.
 */

export const BRAND_NAME = "Kogni";

const WORD = /OpenBot/g;

/** Elements whose text is not prose to rename: code, what a person types, scripts and styles. */
const SKIP =
  "script, style, noscript, textarea, input, code, pre, kbd, samp, [contenteditable=''], [contenteditable='true']";

const ATTRIBUTES = ["title", "aria-label", "aria-description", "placeholder", "alt"];

function rename(text: string): string {
  return text.replace(WORD, BRAND_NAME);
}

function skipped(node: Node): boolean {
  const element = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;
  return !element || Boolean(element.closest(SKIP));
}

function renameText(node: Text): void {
  const value = node.nodeValue;
  if (value?.includes("OpenBot") && !skipped(node)) {
    node.nodeValue = rename(value);
  }
}

function renameAttributes(element: Element): void {
  if (element.closest(SKIP)) return;
  for (const name of ATTRIBUTES) {
    const value = element.getAttribute(name);
    if (value?.includes("OpenBot")) element.setAttribute(name, rename(value));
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
  for (const child of element.querySelectorAll(ATTRIBUTES.map((a) => `[${a}*="OpenBot"]`).join(","))) {
    renameAttributes(child);
  }
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    renameText(text as Text);
  }
}

/** Starts renaming: what is on the page now, and everything drawn or changed after. */
export function brandThePage(): void {
  if (typeof document === "undefined" || typeof MutationObserver === "undefined") return;
  renameTree(document.documentElement);
  new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "characterData") {
        renameText(record.target as Text);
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
