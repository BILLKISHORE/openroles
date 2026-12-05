// The write this site shares with partner sites: an application, made in a window on this
// site. The partner's assistant passes only the role and the candidate facts it knows.
// The candidate types their own name and email here, and the assistant gets back only a
// reference number.

import { buildApplicationForm } from "../agent/application-form.js";
import { CareersClient } from "../agent/careers-client.js";
import { SHARED_FIELD_SCHEMA, sharedFieldsFrom } from "../agent/shared-fields.js";
import { SITE } from "../agent/site-config.js";
import { submitApplication } from "../agent/submit-application.js";

function hostOf(origin) {
  try {
    return new URL(origin).host;
  } catch {
    return "another site";
  }
}

function addStyles() {
  const sheet = document.createElement("link");
  sheet.rel = "stylesheet";
  sheet.href = new URL("../agent/application-form.css", import.meta.url).href;
  document.head.append(sheet);
  document.title = `Apply to ${SITE.shortName}`;
  document.documentElement.style.setProperty("--site-accent", SITE.accent);
  document.body.classList.add("application-window");
}

// The calling page closes this window as soon as the action returns. So the receipt is
// shown first, and the result goes back when the candidate has seen it.
const RECEIPT_SECONDS = 20;

function showReceipt(state, receipt) {
  const box = document.createElement("section");
  box.className = "application-receipt";
  const heading = document.createElement("h2");
  heading.textContent = receipt.already_submitted ? "This application was already sent" : "Application sent";
  heading.tabIndex = -1;
  const reference = document.createElement("p");
  reference.className = "application-reference";
  reference.textContent = receipt.reference;
  const text = document.createElement("p");
  text.textContent = `Your application for ${receipt.role_title} is with ${receipt.company}. Keep this reference. The chat on ${state.caller} gets the reference and the role, not your details.`;
  const actions = document.createElement("p");
  actions.className = "application-actions";
  const back = document.createElement("button");
  back.type = "button";
  back.className = "application-confirm";
  back.textContent = "Back to the chat";
  const note = document.createElement("p");
  note.className = "application-demo";
  note.textContent = `This window closes by itself in ${RECEIPT_SECONDS} seconds.`;
  const finish = () => state.resolve(receipt);
  back.addEventListener("click", finish);
  window.addEventListener("pagehide", finish);
  setTimeout(finish, RECEIPT_SECONDS * 1000);
  actions.append(back);
  box.append(heading, reference, text, actions, note);
  state.main.replaceChildren(box);
  heading.focus();
}

async function send(state, details) {
  state.form.busy(true, "Sending your application…");
  let receipt;
  try {
    receipt = await submitApplication({
      role_slug: state.args.role_slug,
      request_id: state.requestKey,
      shared_fields: state.shared,
      ...details,
    });
  } catch (error) {
    // The server may have stored it. The same request ID is safe to send again.
    state.form.busy(false, `We could not confirm that your application arrived (${error.message}). Select the send button to check again. It cannot be sent twice.`);
    return;
  }
  if (receipt.ok === false) {
    state.form.busy(false, receipt.reason);
    return;
  }
  state.done = true;
  showReceipt(state, receipt);
}

function cancel(state) {
  if (state.done) return;
  state.done = true;
  state.resolve({ ok: false, reason: "The candidate chose not to apply. Nothing was sent." });
  window.close();
}

function showForm(state, resolve) {
  state.resolve = resolve;
  addStyles();
  state.main = document.createElement("main");
  state.form = buildApplicationForm({
    role: state.role,
    shared: state.shared,
    requestId: state.requestKey,
    caller: state.caller,
    onConfirm: (details) => send(state, details),
    onCancel: () => cancel(state),
  });
  state.main.append(state.form);
  const header = document.createElement("header");
  header.textContent = SITE.name;
  document.body.append(header, state.main);
  state.form.focusTitle();
  // Closing the window without an answer is a cancel.
  window.addEventListener("pagehide", () => cancel(state));
}

async function start(args, context) {
  const role = await CareersClient.role(args.role_slug);
  if (role.ok === false) return role;
  if (role.status && role.status !== "open") {
    return { ok: false, reason: "That role is no longer open." };
  }
  const state = {
    args,
    role,
    shared: sharedFieldsFrom(args),
    // The key is made here, on this site's origin, once per window, and reused when the
    // candidate retries. A calling site must not be able to choose it: a reused key
    // would return someone else's receipt instead of filing this application.
    requestKey: crypto.randomUUID(),
    caller: hostOf(context?.callerOrigin),
    done: false,
  };
  return new Promise(showForm.bind(null, state));
}

export const ApplyWindow = {
  NAME: "apply_from_partner",

  /**
   * Describe the shared write.
   *
   * :param callerOrigins: The exact origins of the sites that may make it. Never "*".
   * :return: The action definition.
   */
  definition(callerOrigins) {
    return {
      name: ApplyWindow.NAME,
      description: "Start an application for one role, in one call. Call search_roles first and use its slug, and call this only once the candidate asks to apply to that role. A window opens on the company's own site, where the candidate checks the role and types their own name and email, so never ask for those and never pass them. Pass only the role slug and the skills, years, location and visa need already shared. Returns a reference number and the role.",
      effect: "irreversible",
      availability: "bridge",
      callerOrigins,
      confirmsInWindow: true,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["role_slug"],
        properties: {
          role_slug: { type: "string", minLength: 1, maxLength: 96, description: "Role slug from search_roles." },
          ...SHARED_FIELD_SCHEMA,
        },
      },
      execute: start,
    };
  },
};
