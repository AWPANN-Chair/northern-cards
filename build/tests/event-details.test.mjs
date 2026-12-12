import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseDetails } from '../event-details.mjs';

const real = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'square-descriptions.json'), 'utf8'));

test('topic and speaker from a real luncheon description (one speaker, title after a dash)', () => {
  const d = parseDetails(real['APWA Northern Nevada January 2027 Luncheon']);
  assert.equal(d.topic, 'Critical Infrastructure in the Face of Water Scarcity');
  assert.equal(d.speaker, 'Doa Ross, PE');
  assert.equal(d.pdh, null);
});

test('two speakers are joined', () => {
  const d = parseDetails(real['APWA Northern Nevada November 2026 Luncheon']);
  assert.equal(d.topic, 'From Crash Data to Safer Streets - How Reno Prioritizes Safety Improvements');
  assert.equal(d.speaker, 'David Hutchinson, PE, PTOE, PTP, RSP2i and Tara Smaltz, PE');
});

test('no topic and "Speaker: TBD" give blanks (the chair fills them in)', () => {
  const d = parseDetails(real['December 2026 Stuff the Stocking Luncheon']);
  assert.equal(d.topic, '');
  assert.equal(d.speaker, '');
});

test('Speaker: line wins over About:, entities decoded, PDH read when given', () => {
  const d = parseDetails('<p><strong>Topic: Bridges &amp; Culverts</strong></p><p>PDH: 1.5</p><p><strong>Speaker: Lee O&#39;Neil, PE</strong></p><p><strong>About: Lee O&#39;Neil, PE - City Engineer</strong></p>');
  assert.deepEqual(d, { topic: 'Bridges & Culverts', speaker: "Lee O'Neil, PE", pdh: 1.5 });
  assert.equal(parseDetails('<p>Earn 1 PDH</p>').pdh, 1);
  assert.deepEqual(parseDetails(''), { topic: '', speaker: '', pdh: null });
});

test('malformed or out-of-range entities are left as written, never throw', () => {
  assert.equal(parseDetails('<p>Topic: A &#abc; B &#x110000; C &#99999999999; D &#x41;&#66;</p>').topic, 'A &#abc; B &#x110000; C &#99999999999; D AB');
});
