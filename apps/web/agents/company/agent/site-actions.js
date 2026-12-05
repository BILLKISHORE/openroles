// This page's own actions. The runtime offers each one listed in agent-manifest.json
// under actions.agentTools to the agents as a website_<name> tool.

import { takeApplicantDetails } from "./applicant-details.js";
import { readActions } from "./read-actions.js";
import { SHARED_FIELD_SCHEMA, sharedFieldsFrom } from "./shared-fields.js";
import { submitApplication } from "./submit-application.js";

export const START_APPLICATION = "start_application";

function startApplication() {
  return {
    name: START_APPLICATION,
    description: "Start an application for one role. Call it only when the candidate asks to apply and names one role. A form opens on this page where the candidate checks the role and types their own name and email, so never ask for those. Pass only the role slug and any skills, years, location and visa need they already gave. Returns a reference number.",
    effect: "irreversible",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["role_slug"],
      properties: {
        role_slug: { type: "string", minLength: 1, maxLength: 96, description: "Role slug from search_roles." },
        ...SHARED_FIELD_SCHEMA,
      },
    },
    execute: async (args) => {
      const details = takeApplicantDetails();
      if (!details) {
        return { ok: false, reason: "The application form was not completed, so nothing was sent." };
      }
      return submitApplication({
        role_slug: args.role_slug,
        // The request ID the candidate saw on the form (dialogs.js) is in the details.
        shared_fields: sharedFieldsFrom(args),
        ...details,
      });
    },
  };
}

/**
 * Register this page's actions with the runtime.
 *
 * :param actions: The runtime registry facade with a register(definition) method.
 */
export function registerActions(actions) {
  for (const definition of readActions()) {
    actions.register(definition);
  }
  actions.register(startApplication());
}
