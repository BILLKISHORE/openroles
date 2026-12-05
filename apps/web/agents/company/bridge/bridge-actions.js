// The actions this site shares with other agent sites, through its action bridge. When a
// partner's assistant calls this site, the bridge loads this file in a hidden frame on
// this site's origin, which has no page. Only names in the manifest's actions.agentTools
// reach a partner's agents.

import { readActions } from "../agent/read-actions.js";
import { SITE } from "../agent/site-config.js";
import { ApplyWindow } from "./apply-window.js";

/**
 * Register the shared reads and the shared application write.
 *
 * The reads return only what this site's public pages show, but they are still shared
 * with named callers only, as the site owner asked.
 *
 * :param actions: The runtime registry facade with a register(definition) method.
 */
export function registerActions(actions) {
  const callers = [...SITE.partnerCallers];
  for (const definition of readActions({ availability: "bridge", callerOrigins: callers })) {
    actions.register(definition);
  }
  actions.register(ApplyWindow.definition(callers));
}
