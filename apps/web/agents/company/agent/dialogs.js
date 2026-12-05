// This site's words for the assistant, and its confirmation dialog for each irreversible
// action of its own. /assistant/mount.js loads this file.

import { holdApplicantDetails } from "./applicant-details.js";
import { buildApplicationForm } from "./application-form.js";
import { CareersClient } from "./careers-client.js";
import { sharedFieldsFrom } from "./shared-fields.js";
import { SITE } from "./site-config.js";

export const GREETING = `Ask me about open roles at ${SITE.shortName}: pay ranges, remote work, visa sponsorship and how well a role fits your skills. I can also start an application. You type your name and email into our form, never into this chat.`;

function addStyles() {
  if (document.querySelector("link[data-application-form]")) return;
  const sheet = document.createElement("link");
  sheet.rel = "stylesheet";
  sheet.href = new URL("./application-form.css", import.meta.url).href;
  sheet.dataset.applicationForm = "true";
  document.head.append(sheet);
}

/**
 * Show the application form in a dialog on this page.
 *
 * :param item: The start_application call waiting for confirmation.
 * :return: True when the candidate confirmed. Their details are then held for the action.
 * :raises Error: The site's reason when the role cannot be applied to, so no dialog opens.
 */
async function reviewApplication(item) {
  const role = await CareersClient.role(item.arguments.role_slug);
  if (role.ok === false) {
    throw new Error(role.reason);
  }
  if (role.status && role.status !== "open") {
    throw new Error("That role is no longer open.");
  }
  addStyles();
  // Made here and shown on the form, so the receipt is bound to what the candidate reviewed.
  const requestId = crypto.randomUUID();
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "application-dialog";
    dialog.setAttribute("aria-labelledby", "application-title");
    const form = buildApplicationForm({
      role,
      shared: sharedFieldsFrom(item.arguments),
      requestId,
      caller: "",
      onConfirm: (details) => {
        holdApplicantDetails({ ...details, request_id: requestId });
        dialog.close("confirm");
      },
      onCancel: () => dialog.close("decline"),
    });
    dialog.append(form);
    // Escape also closes the dialog, without "confirm".
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve(dialog.returnValue === "confirm");
    });
    document.body.append(dialog);
    dialog.showModal();
    form.focusTitle();
  });
}

export const reviewers = {
  start_application: reviewApplication,
};
