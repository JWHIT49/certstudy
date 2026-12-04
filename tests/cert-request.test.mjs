import test from 'node:test';
import assert from 'node:assert/strict';
import { REQUEST_TO, LIMITS, validateRequest, requestMailto, requestText } from '../js/cert-request.js';

test('cert request: only the exam code is required, values are tidied, and bad links or over-long values are refused', () => {
  const ok = validateRequest({ code: '  SC-300 ', name: '', link: '', details: '' });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.values, { code: 'SC-300', name: '', link: '', details: '' });

  assert.ok(validateRequest({ code: '   ' }).errors.code, 'the exam code is required');
  assert.ok(validateRequest({ code: 'SC-300', link: 'javascript:alert(1)' }).errors.link);
  assert.ok(validateRequest({ code: 'SC-300', link: 'learn.microsoft.com/credentials' }).errors.link, 'a link needs its https:// start');
  assert.equal(validateRequest({ code: 'SC-300', link: 'https://learn.microsoft.com/credentials/certifications/exams/sc-300/' }).ok, true);
  assert.ok(validateRequest({ code: 'S'.repeat(LIMITS.code + 1) }).errors.code);
  assert.ok(validateRequest({ code: 'SC-300', details: 'x'.repeat(LIMITS.details + 1) }).errors.details);
  assert.equal(validateRequest({ code: 'SC-300', details: 'x'.repeat(LIMITS.details) }).ok, true);

  // One-line fields cannot carry a line break, so nothing typed there can start a new mail header; the details keep their own lines.
  assert.equal(validateRequest({ code: 'SC-300\r\nBcc: someone@example.test' }).values.code, 'SC-300 Bcc: someone@example.test');
  assert.equal(validateRequest({ code: 'SC-300', details: 'first\r\nsecond\r\n' }).values.details, 'first\nsecond');
});

test('cert request: typed text cannot add a recipient or another header to the mailto link', () => {
  const nasty = 'a&bcc=evil@example.test&body=x?y#z%20+ caf\u00e9 \u{1F600}';
  const { values } = validateRequest({ code: 'SC-300', name: nasty, link: 'https://example.test/?cc=evil@example.test&x=1', details: `${nasty}\nsecond line` });
  const url = new URL(requestMailto(values));

  assert.equal(url.protocol, 'mailto:');
  assert.equal(url.pathname, REQUEST_TO);
  assert.deepEqual([...url.searchParams.keys()], ['subject', 'body']);
  assert.equal(url.searchParams.get('subject'), 'CertStudy request: SC-300');

  const body = url.searchParams.get('body');
  assert.ok(body.includes(`Exam name: ${nasty}\r\n`), 'typed text arrives exactly as typed');
  assert.ok(body.includes('Study guide: https://example.test/?cc=evil@example.test&x=1\r\n'));
  assert.ok(body.endsWith(`Anything else:\r\n${nasty}\r\nsecond line`), 'the details keep their line breaks');
  assert.equal(body.replace(/\r\n/g, '').match(/[\r\n]/), null, 'every line break is a complete CRLF pair');
});

test('cert request: blank optional fields leave no empty lines, and the copyable text starts with the recipient and subject', () => {
  const minimal = requestText(validateRequest({ code: 'AZ-104' }).values);
  assert.ok(minimal.startsWith(`To: ${REQUEST_TO}\nSubject: CertStudy request: AZ-104\n\n`));
  assert.ok(!/Exam name|Study guide|Anything else/.test(minimal));

  const full = requestText(validateRequest({ code: 'AZ-104', name: 'Azure Administrator', link: 'https://learn.microsoft.com/', details: 'Planning for March' }).values);
  assert.ok(full.includes('Exam code: AZ-104\nExam name: Azure Administrator\nStudy guide: https://learn.microsoft.com/\n\nAnything else:\nPlanning for March'));
});
