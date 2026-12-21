import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readLanguage, tr, trDisplay, languageHeaders } from './i18n';
test('English is the default, with a persistent Polish preference', () => {
  assert.equal(readLanguage({getItem: () => null}), 'en');
  assert.equal(readLanguage({getItem: () => 'pl'}), 'pl');
  assert.equal(readLanguage({getItem: () => 'unknown'}), 'en');
  assert.equal(languageHeaders['Accept-Language'], 'en');
});
test('English UI and server display templates translate while preserving values', () => {
  assert.equal(tr('Szkolenie'), 'Training');
  assert.equal(trDisplay('Domena podszywa się pod PayPal'), 'Domain impersonates PayPal');
  assert.equal(trDisplay('example.invalid'), 'example.invalid');
});
test('rule-generated urgency and URL-shortener warning titles are translated', () => {
  assert.equal(trDisplay('Silna presja czasu i wymuszanie natychmiastowej reakcji'), 'Strong time pressure and demand for immediate action');
  assert.equal(trDisplay('Link prowadzi przez skracacz'), 'Link uses a URL shortener');
});
