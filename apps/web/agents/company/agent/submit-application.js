// Sends one application and turns the API's answer into what an agent may see.

import { CareersClient } from "./careers-client.js";

/**
 * Submit the application and return a receipt without the candidate's own details.
 *
 * :param application: role_slug, request_id, candidate_name, candidate_email, shared_fields
 *   and cover_note.
 * :return: {ok: true, reference, ...} or {ok: false, reason}.
 * :raises CareersApiError: When the outcome is unknown. The same request_id is safe to retry.
 */
export async function submitApplication(application) {
  const receipt = await CareersClient.apply(application);
  if (receipt.ok === false) return receipt;
  return {
    ok: true,
    status: "submitted",
    reference: receipt.reference,
    role_slug: receipt.role_slug,
    role_title: receipt.role_title,
    company: receipt.company,
    already_submitted: receipt.duplicate === true,
    note: "The candidate typed their own details on the company's form. They are not included here.",
  };
}
