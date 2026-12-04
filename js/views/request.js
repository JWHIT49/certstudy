import { h, icon } from '../dom.js';
import { loadCatalog } from '../content.js';
import { toast } from '../ui.js';
import { REQUEST_TO, LIMITS, validateRequest, requestMailto, requestText } from '../cert-request.js';

const FIELDS = ['code', 'name', 'link', 'details'];

/** The "Request a certification" form. The app sends nothing itself: it hands a ready-made message to the person's own mail app. */
export async function requestView() {
  const available = await loadCatalog().then((catalog) => catalog.packs.map((p) => p.code)).catch(() => []);

  const controls = {
    code: h('input', {
      id: 'request-code', class: 'input', type: 'text', maxlength: LIMITS.code, autocomplete: 'off', autocapitalize: 'characters', autocorrect: 'off',
      spellcheck: 'false', enterkeyhint: 'next', placeholder: 'For example, SC-300', 'aria-required': 'true', 'aria-describedby': 'request-code-error',
    }),
    name: h('input', {
      id: 'request-name', class: 'input', type: 'text', maxlength: LIMITS.name, autocomplete: 'off', enterkeyhint: 'next',
      placeholder: 'For example, Microsoft Identity and Access Administrator', 'aria-describedby': 'request-name-error',
    }),
    link: h('input', {
      id: 'request-link', class: 'input', type: 'url', inputmode: 'url', maxlength: LIMITS.link, autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off',
      spellcheck: 'false', enterkeyhint: 'next', placeholder: 'https://learn.microsoft.com/credentials/certifications/', 'aria-describedby': 'request-link-error',
    }),
    details: h('textarea', {
      id: 'request-details', class: 'input textarea', rows: 4, maxlength: LIMITS.details, autocomplete: 'off',
      placeholder: 'For example, when you plan to take the exam, or which topics you most want covered.', 'aria-describedby': 'request-details-error',
    }),
  };
  const errors = Object.fromEntries(FIELDS.map((key) => [key, h('span', { id: `request-${key}-error`, class: 'field-error', role: 'alert' })]));
  const field = (key, label) => h('div', { class: 'field' }, h('label', { class: 'field-label', for: `request-${key}` }, label), controls[key], errors[key]);

  const setError = (key, message) => {
    errors[key].textContent = message;
    if (message) controls[key].setAttribute('aria-invalid', 'true');
    else controls[key].removeAttribute('aria-invalid');
  };
  for (const key of FIELDS) controls[key].addEventListener('input', () => setError(key, ''));

  /** Shows what is wrong and returns null, or returns the tidied values. */
  const check = () => {
    const result = validateRequest(Object.fromEntries(FIELDS.map((key) => [key, controls[key].value])));
    for (const key of FIELDS) setError(key, result.errors[key] ?? '');
    if (result.ok) return result.values;
    controls[FIELDS.find((key) => result.errors[key])].focus();
    return null;
  };

  // Shown for the "no mail app" case, where the clipboard may also be unavailable.
  const manual = h('textarea', { class: 'input textarea', readonly: true, rows: 6, hidden: true, 'aria-label': 'Request text to copy' });
  const note = h('div', { class: 'card request-note', role: 'status', hidden: true },
    h('b', null, 'Nothing is sent until you press Send in your email app.'),
    h('p', null, 'No email app opened? Choose Copy request, then paste it into an email to ', h('a', { href: `mailto:${REQUEST_TO}` }, REQUEST_TO), '.'),
    manual);
  const reveal = () => {
    note.hidden = false;
    note.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };

  const send = () => {
    const values = check();
    if (!values) return;
    // Clicking a real mailto: link is what hands the message to the default mail app, on phones and computers alike.
    const link = h('a', { href: requestMailto(values), hidden: true });
    document.body.append(link);
    link.click();
    link.remove();
    reveal();
  };

  const copy = async () => {
    const values = check();
    if (!values) return;
    const text = requestText(values);
    try {
      await navigator.clipboard.writeText(text);
      toast('Copied. Paste it into an email.');
    } catch {
      manual.value = text;
      manual.hidden = false;
      manual.focus();
      manual.select();
      toast('Could not copy automatically. The text below is selected: copy it.');
    }
    reveal();
  };

  const form = h('form', { class: 'card', novalidate: true, onsubmit: (e) => { e.preventDefault(); send(); } },
    field('code', 'Exam code'),
    field('name', 'Exam name (optional)'),
    field('link', 'Study guide link (optional)'),
    field('details', 'Anything else that would help? (optional)'),
    h('div', { class: 'btn-row wrap request-actions' },
      h('button', { type: 'submit', class: 'btn primary' }, icon('mail', 20), 'Send by email'),
      h('button', { type: 'button', class: 'btn', onclick: copy }, icon('copy', 20), 'Copy request')));

  const el = h('div', { class: 'page' },
    h('p', { class: 'muted' }, 'Which exam would you like to see in CertStudy? Fill in what you know; only the exam code is required.'),
    available.length ? h('p', { class: 'muted small' }, `Already in CertStudy: ${available.join(', ')}.`) : null,
    form,
    note,
    h('p', { class: 'muted small center footnote' }, 'Sending opens a message in your own email app, addressed to the person who looks after CertStudy. The app itself sends nothing.'));
  return { el, title: 'Request a certification', back: '#/' };
}
