// The application form. The page's own confirmation dialog and the window a partner
// site's visitor gets both show it, so both ask for the same details in the same words.
// Everything is built with textContent: no value from an agent is ever parsed as HTML.

import { SITE } from "./site-config.js";
import { describeSharedFields } from "./shared-fields.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FIELDS = [
  { name: "candidate_name", label: "Full name", type: "text", autocomplete: "name", maxLength: 160 },
  { name: "candidate_email", label: "Email", type: "email", autocomplete: "email", maxLength: 254 },
];
const NOTE_MAX = 2000;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function salary(role) {
  const format = new Intl.NumberFormat("en-US", { style: "currency", currency: role.currency, maximumFractionDigits: 0 });
  return `${format.format(role.salary_min)} to ${format.format(role.salary_max)} a year`;
}

function summary(role, shared, requestId) {
  const list = element("dl", "", "application-summary");
  const rows = [
    ["Role", role.title],
    ["Team", role.team],
    ["Location", role.remote && !/remote/i.test(role.location) ? `${role.location} (remote)` : role.location],
    ["Salary range", salary(role)],
    ["Visa sponsorship", role.visa_sponsorship ? "Offered for this role" : "Not offered for this role"],
  ];
  for (const [label, text] of rows) {
    list.append(element("dt", label), element("dd", text));
  }
  const sharedRows = describeSharedFields(shared);
  const sharedBox = element("section", "", "application-shared");
  sharedBox.append(element("h3", `What ${SITE.shortName} will receive with your application`));
  const sharedList = element("dl", "", "application-summary");
  for (const [label, text] of sharedRows) {
    sharedList.append(element("dt", label), element("dd", text));
  }
  sharedList.append(element("dt", "Your details"), element("dd", "The name, email and note you type below"));
  sharedList.append(element("dt", "Request ID"), element("dd", requestId, "application-request-id"));
  sharedBox.append(sharedList);
  return [list, sharedBox];
}

function field(spec) {
  const id = `application-${spec.name}`;
  const wrap = element("p", "", "application-field");
  const label = element("label", spec.label);
  label.htmlFor = id;
  const input = document.createElement("input");
  input.id = id;
  input.name = spec.name;
  input.type = spec.type;
  input.autocomplete = spec.autocomplete;
  input.maxLength = spec.maxLength;
  input.required = true;
  const error = element("span", "", "application-error");
  error.id = `${id}-error`;
  error.setAttribute("role", "alert");
  input.setAttribute("aria-describedby", error.id);
  wrap.append(label, input, error);
  return wrap;
}

function noteField() {
  const wrap = element("p", "", "application-field");
  const label = element("label", "Note to the hiring team (optional)");
  label.htmlFor = "application-cover_note";
  const input = document.createElement("textarea");
  input.id = "application-cover_note";
  input.name = "cover_note";
  input.maxLength = NOTE_MAX;
  input.rows = 3;
  wrap.append(label, input);
  return wrap;
}

/**
 * Check the details the candidate typed.
 *
 * :param values: The form's candidate_name, candidate_email and cover_note.
 * :return: An object of field name to message. Empty when everything is fine.
 */
export function applicantProblems(values) {
  const problems = {};
  if (!values.candidate_name.trim()) problems.candidate_name = "Enter your name.";
  if (!EMAIL.test(values.candidate_email.trim())) problems.candidate_email = "Enter an email address, such as name@example.com.";
  return problems;
}

function readValues(form) {
  return {
    candidate_name: form.elements.candidate_name.value,
    candidate_email: form.elements.candidate_email.value,
    cover_note: form.elements.cover_note.value,
  };
}

function showProblems(form, problems) {
  let first = null;
  for (const spec of FIELDS) {
    const input = form.elements[spec.name];
    const message = problems[spec.name] || "";
    form.querySelector(`#application-${spec.name}-error`).textContent = message;
    input.setAttribute("aria-invalid", message ? "true" : "false");
    if (message && !first) first = input;
  }
  first?.focus();
}

/**
 * Build the application form.
 *
 * :param options: role (from the careers API), shared (the candidate facts an agent passed),
 *   requestId, caller (the partner site's host, or "" on this site's own page), onConfirm
 *   (called with the trimmed applicant details) and onCancel.
 * :return: The form element, with a busy(isBusy, message) method for the submit state.
 */
export function buildApplicationForm(options) {
  const form = element("form", "", "application-form");
  form.noValidate = true;
  const heading = element("h2", `Apply to ${SITE.shortName}`);
  heading.id = "application-title";
  heading.tabIndex = -1;
  const intro = options.caller
    ? `The assistant on ${options.caller} asked us to start this application for you. Type your details here, not in the chat. Nothing is sent until you confirm.`
    : "Type your details here, not in the chat. Nothing is sent until you confirm.";
  const status = element("p", "", "application-status");
  status.setAttribute("role", "status");
  const confirm = element("button", `Send my application to ${SITE.shortName}`, "application-confirm");
  confirm.type = "submit";
  const cancel = element("button", "Don't apply", "application-cancel");
  cancel.type = "button";
  const actions = element("p", "", "application-actions");
  actions.append(confirm, cancel);
  form.append(
    heading,
    element("p", intro),
    ...summary(options.role, options.shared, options.requestId),
    ...FIELDS.map(field),
    noteField(),
    element("p", "Demo company: fictional data. No real application is filed.", "application-demo"),
    status,
    actions,
  );
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const values = readValues(form);
    const problems = applicantProblems(values);
    showProblems(form, problems);
    if (Object.keys(problems).length) return;
    options.onConfirm({
      candidate_name: values.candidate_name.trim(),
      candidate_email: values.candidate_email.trim(),
      cover_note: values.cover_note.trim() || null,
    });
  });
  cancel.addEventListener("click", () => options.onCancel());
  form.busy = (isBusy, message) => {
    confirm.disabled = isBusy;
    cancel.disabled = isBusy;
    status.textContent = message || "";
  };
  form.focusTitle = () => heading.focus();
  return form;
}
