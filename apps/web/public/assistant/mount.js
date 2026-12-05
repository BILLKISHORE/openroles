// Mounts the assistant in the page's assistant section. Adapted from the upstream skill's
// templates/site.js. The four sites share this file; each site's own words and dialogs
// come from its /agent/dialogs.js.
//
// The page needs the mount markup: #assistant-status and #agent-app with its
// data-ns-slot children (components/assistant/AssistantSection.tsx).

const SITE_BASE = `${location.origin}/`;
// The upstream runtime decorates some of its own labels with emoji and long dashes. This
// site shows plain text, so they are removed from the runtime's chrome as it is written.
// Message text and the request quoted on a consent card are content, not chrome, and are
// never changed: what the visitor reads there is exactly what was said or will be sent.
// The runtime's files stay untouched.
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]\s?/gu;
const LEADING_EMOJI = /^[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]+\s?/u;
const SPACED_DASH = /\s[\u2014\u2013]\s/g;

/**
 * The plain form of one text node of the runtime's output, or the same text when the
 * node is content.
 *
 * :param text: The text node.
 * :return: The text to show.
 */
function plainText(text) {
  const element = text.parentElement;
  const value = text.nodeValue;
  if (!element) return value;
  if (!element.closest("#ns-msgs")) {
    // Header, badges, settings and the agents panel.
    return value.replace(EMOJI, "").replace(SPACED_DASH, ": ");
  }
  if (element.closest(".ns-consent-title")) {
    return value.replace(LEADING_EMOJI, "");
  }
  // The runtime's warning sign before an error message it wrote itself.
  const message = element.closest(".ns-msg");
  if (message && message.firstChild === text) {
    return value.replace(/^\u26A0\uFE0F?\s?/u, "");
  }
  return value;
}

export class AssistantMount {
  static engine = null;
  static site = { GREETING: "", reviewers: {} };

  /**
   * Boot the runtime and report the result in the status line.
   *
   * :return: The runtime engine, or null when boot failed.
   */
  static async start() {
    const status = document.querySelector("#assistant-status");
    try {
      AssistantMount.site = await import(`${SITE_BASE}agent/dialogs.js`);
      // Load the runtime here, so a missing or broken runtime is reported too.
      const { boot } = await import(`${SITE_BASE}runtime/index.js`);
      const booted = await boot("#agent-app", {
        originUrl: SITE_BASE,
        sandboxWorkerUrl: `${SITE_BASE}runtime/sandbox-worker.js`,
      });
      AssistantMount.keepTextPlain(document.querySelector("#agent-app"));
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;
      status.textContent = "Assistant connected to this page.";
      status.dataset.state = "ready";
      AssistantMount.greet();
      document.dispatchEvent(new CustomEvent("assistant:ready"));
      return booted.engine;
    } catch (error) {
      // The page must keep working without the assistant.
      status.textContent = "The assistant could not load. You can still use the page directly.";
      status.dataset.state = "failed";
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  /**
   * Remove decoration from the runtime's own labels, now and as it writes more.
   *
   * :param root: The element the runtime renders into.
   */
  static keepTextPlain(root) {
    const clean = (node) => {
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      for (let text = walker.nextNode(); text; text = walker.nextNode()) {
        const plain = plainText(text);
        if (plain !== text.nodeValue) {
          text.nodeValue = plain;
        }
      }
    };
    clean(root);
    new MutationObserver((changes) => {
      for (const change of changes) {
        if (change.type === "characterData") {
          clean(change.target.parentNode ?? root);
        }
        for (const added of change.addedNodes) {
          clean(added.nodeType === Node.TEXT_NODE ? added.parentNode ?? root : added);
        }
      }
    }).observe(root, { childList: true, subtree: true, characterData: true });
  }

  /**
   * Replace the runtime's general first chat message with the site's greeting.
   */
  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first && AssistantMount.site.GREETING) {
      first.textContent = AssistantMount.site.GREETING;
    }
  }

  /**
   * Ask the visitor to confirm actions before they run. One of this page's own actions
   * with a reviewer in /agent/dialogs.js gets this site's dialog. Anything else, such as
   * a partner site's action, gets the runtime's own dialog.
   *
   * :param items: The actions waiting for confirmation, each with action, origin, effect
   *   and arguments.
   * :return: True when the visitor confirms.
   * :raises Error: The site's reason when its own check refuses the action, or when a chat
   *   form bundles one of this page's reviewed actions with other actions.
   */
  static async review(items) {
    const reviewers = AssistantMount.site.reviewers || {};
    const isOwn = (item) => item.origin === location.origin && Object.hasOwn(reviewers, item.action);
    if (items.length > 1 && items.some(isOwn)) {
      throw new Error("Nothing ran. That action needs its own confirmation, so ask the assistant to do it on its own.");
    }
    let confirmed = false;
    if (items.length === 1 && isOwn(items[0])) {
      confirmed = await reviewers[items[0].action](items[0]);
    } else {
      confirmed = await AssistantMount.defaultReview(items);
    }
    AssistantMount.keepFocusInChat();
    return confirmed;
  }

  /**
   * Show the partner consent card, name it for screen readers and focus its title.
   *
   * :param info: The runtime's consent request.
   * :return: "allow", "always" or "decline".
   */
  static async consent(info) {
    const answer = AssistantMount.defaultConsent(info);
    AssistantMount.focusConsentCard();
    const decision = await answer;
    AssistantMount.keepFocusInChat();
    return decision;
  }

  static focusConsentCard() {
    const cards = document.querySelectorAll("#ns-msgs .ns-consent");
    const card = cards[cards.length - 1];
    const title = card ? card.querySelector(".ns-consent-title") : null;
    if (!title) {
      return;
    }
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", title.textContent);
    // A visitor typing in the page's own form keeps focus, and their keystrokes.
    const active = document.activeElement;
    if (active && active !== document.body && !active.closest("#agent-app")) {
      return;
    }
    // Enter cannot activate a title, so a stray Enter answers nothing.
    title.tabIndex = -1;
    title.focus();
  }

  static keepFocusInChat() {
    if (document.activeElement === document.body || document.activeElement === null) {
      document.querySelector("#ns-input")?.focus();
    }
  }
}

// components/assistant/AssistantSection.tsx imports this module and calls start() each
// time the section mounts, so the assistant also boots after a client-side navigation.
