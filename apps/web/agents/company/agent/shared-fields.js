// The candidate facts an agent may pass along. Name, email, phone and CV are never among
// them: the candidate types those into this site's own application form.

export const SHARED_FIELD_SCHEMA = {
  skills: {
    type: "array",
    minItems: 1,
    maxItems: 50,
    items: { type: "string", minLength: 1, maxLength: 60 },
    description: "The candidate's skills, as they gave them.",
  },
  years: {
    type: "number",
    minimum: 0,
    maximum: 60,
    description: "Years of professional experience, from the candidate.",
  },
  location: {
    type: "string",
    maxLength: 120,
    description: "Where the candidate is based, such as a city or country.",
  },
  needs_visa: {
    type: "boolean",
    description: "True when the candidate needs visa sponsorship.",
  },
};

export const SHARED_FIELD_LABELS = {
  skills: "Skills",
  years: "Years of experience",
  location: "Location",
  needs_visa: "Needs visa sponsorship",
};

/**
 * Keep only the shareable candidate facts from an action's arguments.
 *
 * :param args: The validated action arguments.
 * :return: An object with only skills, years, location and needs_visa, when given.
 */
export function sharedFieldsFrom(args) {
  const shared = {};
  for (const key of Object.keys(SHARED_FIELD_SCHEMA)) {
    if (args[key] !== undefined) shared[key] = args[key];
  }
  return shared;
}

/**
 * Describe shared fields as label and text pairs, for a confirmation form.
 *
 * :param shared: The object sharedFieldsFrom returned.
 * :return: A list of [label, text] pairs, in a fixed order.
 */
export function describeSharedFields(shared) {
  const rows = [];
  for (const [key, label] of Object.entries(SHARED_FIELD_LABELS)) {
    const value = shared[key];
    if (value === undefined) continue;
    let text = String(value);
    if (Array.isArray(value)) text = value.join(", ");
    if (typeof value === "boolean") text = value ? "Yes" : "No";
    rows.push([label, text]);
  }
  return rows;
}
