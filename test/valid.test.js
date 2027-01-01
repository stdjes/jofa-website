import test from 'node:test';
import assert from 'node:assert/strict';
import { emailWrong, phoneWrong } from '../lib/valid.js';
import { check } from '../lib/fields.js';
test('a wrong email or phone number is explained, with an example, and a proper one passes', () => {
  for (const x of ['ngozi@gmail.com', 'a.b+c@mail.co.uk', 'x@abc.ng', 'ada@school.edu.ng', 'info@johnnyfootballacademy.com']) assert.equal(emailWrong(x), '', x);
  for (const x of ['ngozi', 'ngozi@', '@gmail.com', 'ngozi@gmail', 'n g@gmail.com', 'n@g@gmail.com', 'n@gmail..com', 'n@gmail.com.', '<b>@gmail.com']) assert.match(emailWrong(x), /For example, name@gmail\.com/, x);
  for (const x of ['ngozi@gmial.com', 'ngozi@gmail.con', 'ngozi@gmail.co']) assert.equal(emailWrong(x), 'Did you mean ngozi@gmail.com?');
  for (const x of ['08031234567', '0803 123 4567', '+234 803 123 4567', '+44 20 7946 0958']) assert.equal(phoneWrong(x), '', x);
  for (const x of ['0803123456', '080312345678', '0803abc4567', '12345']) assert.match(phoneWrong(x), /For example, 0803 123 4567/, x);
  const { errors } = check('contact', { name: 'Ngozi Eze', phone: '0803', email: 'ngozi@gmial.com', message: 'Hello' }, '2027-01-01'); assert.deepEqual(Object.keys(errors), ['phone', 'email']);
});
