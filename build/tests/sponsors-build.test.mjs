import test from 'node:test';
import assert from 'node:assert/strict';
import { checkinUrl, keyFor, clean, fetchSponsors } from '../sponsors.mjs';

test('sponsors.mjs reads the check-in URL from officers.yml', () => {
  assert.equal(checkinUrl('term: x\ncheckin_url: "https://script.google.com/macros/s/AB-c_1/exec"\n'), 'https://script.google.com/macros/s/AB-c_1/exec');
  assert.equal(checkinUrl('term: x\n'), '');
});

test('sponsors.mjs keeps only upcoming events and plain names', () => {
  assert.deepEqual(clean({ A: ['Ray Eng', 'Ray Eng', ' <b>X</b> ', ''], B: ['Old'], C: 'nope' }, ['A', 'C', 'D']), { A: ['Ray Eng', 'bX/b'] });
});

test('sponsors.mjs asks with the passphrase key and fails loudly on a refusal', async () => {
  let sent;
  const ok = async (u, o) => { sent = JSON.parse(o.body); return { status: 200, json: async () => ({ ok: true, sponsors: { A: ['Ray Eng'] } }) }; };
  assert.deepEqual(await fetchSponsors('u', 'pw', ['A'], ok), { A: ['Ray Eng'] });
  assert.deepEqual(sent, { op: 'sp-list', key: keyFor('pw') });
  const no = async () => ({ status: 200, json: async () => ({ ok: false, error: 'key' }) });
  await assert.rejects(fetchSponsors('u', 'bad', ['A'], no), /key/);
});
