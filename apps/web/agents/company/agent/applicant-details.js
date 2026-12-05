// Holds what the candidate typed in the confirmation dialog for the short moment between
// their confirmation and the action that sends it. The details never pass through an agent.

let pending = null;

/**
 * Keep the details for the next start_application call.
 *
 * :param details: candidate_name, candidate_email, cover_note and the request_id shown
 *   on the form.
 */
export function holdApplicantDetails(details) {
  pending = { ...details };
}

/**
 * Take the held details. They can be taken once.
 *
 * :return: The details, or null when the dialog did not supply any.
 */
export function takeApplicantDetails() {
  const details = pending;
  pending = null;
  return details;
}
