// The "Request a certification" email. Pure (no DOM), so it is unit-tested; views/request.js builds the screen around it.
// The app itself sends nothing: the person's own mail app opens with this message ready, and they press Send.

/** Where requests are sent. It ships with the site, so it is public. */
export const REQUEST_TO = 'jowhitfi@microsoft.com';

/** Longest value for each field. Kept modest so the whole mailto: link stays under the roughly 2000 characters some mail programs accept. */
export const LIMITS = { code: 20, name: 100, link: 250, details: 500 };

const oneLine = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const multiLine = (s) => String(s ?? '').replace(/\r\n?/g, '\n').trim();

function isWebLink(text) {
  try {
    const { protocol } = new URL(text);
    return protocol === 'https:' || protocol === 'http:';
  } catch {
    return false;
  }
}

/** Tidies what was typed and says what is wrong with it. errors is keyed by field name; each message can be shown as it is. */
export function validateRequest(input) {
  const values = { code: oneLine(input.code), name: oneLine(input.name), link: oneLine(input.link), details: multiLine(input.details) };
  const errors = {};
  if (!values.code) errors.code = 'Enter the exam code, for example SC-300.';
  for (const key of Object.keys(LIMITS)) {
    if (!errors[key] && values[key].length > LIMITS[key]) errors[key] = `Use ${LIMITS[key]} characters or fewer.`;
  }
  if (values.link && !errors.link && !isWebLink(values.link)) errors.link = 'Enter a full web address that starts with https://';
  return { ok: Object.keys(errors).length === 0, values, errors };
}

const subjectOf = (v) => `CertStudy request: ${v.code}`;

const bodyOf = (v) => [
  'Hello, I would like to request a certification for CertStudy.',
  '',
  `Exam code: ${v.code}`,
  v.name ? `Exam name: ${v.name}` : null,
  v.link ? `Study guide: ${v.link}` : null,
  ...(v.details ? ['', 'Anything else:', v.details] : []),
].filter((line) => line !== null).join('\n');

/** A mailto: link for validated values. encodeURIComponent escapes & = ? # and line breaks, so typed text cannot add a recipient or header. */
export function requestMailto(values, to = REQUEST_TO) {
  return `mailto:${to}?subject=${encodeURIComponent(subjectOf(values))}&body=${encodeURIComponent(bodyOf(values).replace(/\n/g, '\r\n'))}`;
}

/** The same message as plain text, for someone without a mail app to paste into an email. */
export const requestText = (values, to = REQUEST_TO) => `To: ${to}\nSubject: ${subjectOf(values)}\n\n${bodyOf(values)}`;
