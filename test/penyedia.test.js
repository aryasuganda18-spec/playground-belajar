import test from 'node:test';
import assert from 'node:assert/strict';
import { susunPermintaan, ambilJawaban, galatStatus, urlKustom, tanyaModel, PENYEDIA } from '../supabase/functions/gerbang/penyedia.ts';
test('adapter penyedia AI: OpenRouter, Gemini, Claude, OpenAI, Groq, DeepSeek, Mistral, kustom', async () => {
const psn = [{ role: 'system', content: 'S' }, { role: 'user', content: 'U' }];
// OpenAI-compatible
for (const p of ['openrouter', 'groq', 'deepseek', 'mistral']) { const r = susunPermintaan({ penyedia: p, kunci: 'K' }, psn, 0.3); assert.equal(r.headers.Authorization, 'Bearer K'); assert.equal(r.body.temperature, 0.3); assert.deepEqual(r.body.messages, psn); }
const orr = susunPermintaan({ penyedia: 'openrouter', kunci: 'K' }, psn, 0.1); assert.equal(orr.body.model, 'openrouter/free'); assert.equal(orr.body.models.length, 2);
const oa = susunPermintaan({ penyedia: 'openai', kunci: 'K', model: 'gpt-x' }, psn, 0.1); assert.equal('temperature' in oa.body, false); assert.equal(oa.url, 'https://api.openai.com/v1/chat/completions');
// Gemini
const g = susunPermintaan({ penyedia: 'gemini', kunci: 'GK', model: 'models/gemini-2.5-pro' }, psn, 0.2);
assert.equal(g.url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent'); assert.equal(g.headers['x-goog-api-key'], 'GK');
assert.equal(g.body.systemInstruction.parts[0].text, 'S'); assert.equal(g.body.contents[0].parts[0].text, 'U'); assert.equal(g.body.generationConfig.temperature, 0.2);
// Claude
const a = susunPermintaan({ penyedia: 'anthropic', kunci: 'AK' }, psn, 0.2);
assert.equal(a.url, 'https://api.anthropic.com/v1/messages'); assert.equal(a.headers['x-api-key'], 'AK'); assert.equal(a.headers['anthropic-version'], '2023-06-01');
assert.equal(a.body.system, 'S'); assert.deepEqual(a.body.messages, [{ role: 'user', content: 'U' }]); assert.equal(a.body.model, 'claude-haiku-5-5'); assert.ok(a.body.max_tokens > 0); assert.equal('temperature' in a.body, false);
// Kustom
assert.equal(urlKustom('https://api.together.xyz/v1'), 'https://api.together.xyz/v1/chat/completions');
assert.equal(urlKustom('https://x.example.com/v1/chat/completions/'), 'https://x.example.com/v1/chat/completions');
for (const buruk of ['http://api.example.com/v1', 'https://localhost/v1', 'https://127.0.0.1/v1', 'https://169.254.169.254/x', 'https://[::1]/v1', 'https://server.local/v1', 'bukan url']) assert.throws(() => urlKustom(buruk), /Alamat penyedia kustom/);
assert.throws(() => susunPermintaan({ penyedia: 'custom', kunci: 'K', url: 'https://a.example.com/v1' }, psn, 0.1), /model belum diisi/i);
assert.equal(susunPermintaan({ penyedia: 'custom', kunci: 'K', url: 'https://a.example.com/v1', model: 'm' }, psn, 0.1).body.model, 'm');
// Jawaban tiap format
assert.equal(ambilJawaban('openai', { choices: [{ message: { content: ' Halo ' } }] }), 'Halo');
assert.equal(ambilJawaban('openrouter', { choices: [{ message: { content: [{ text: 'a' }, { text: 'b' }] } }] }), 'ab');
assert.equal(ambilJawaban('gemini', { candidates: [{ content: { parts: [{ text: 'x' }, { text: 'y' }] } }] }), 'xy');
assert.equal(ambilJawaban('anthropic', { content: [{ type: 'thinking', text: 'abaikan' }, { type: 'text', text: 'Jawab' }] }), 'Jawab');
assert.throws(() => ambilJawaban('gemini', { candidates: [{ finishReason: 'SAFETY' }] }), /kosong/);
// Kode galat
assert.match(galatStatus('gemini', 403).message, /ditolak/); assert.match(galatStatus('anthropic', 404).message, /model/i); assert.equal(galatStatus('groq', 429).kode, 'AI_SIBUK'); assert.equal(galatStatus('openai', 500).kode, 'AI_GALAT');
// tanyaModel dengan fetch tiruan
let dipanggil; const palsu = async (u, o) => { dipanggil = { u, o }; return { ok: true, json: async () => ({ content: [{ type: 'text', text: 'OK' }] }) }; };
assert.equal(await tanyaModel({ penyedia: 'anthropic', kunci: 'AK' }, psn, 0.1, palsu), 'OK'); assert.equal(JSON.parse(dipanggil.o.body).system, 'S');
const gagal = async () => ({ ok: false, status: 401, json: async () => ({}) });
await assert.rejects(tanyaModel({ penyedia: 'openai', kunci: 'K' }, psn, 0.1, gagal), (e) => e.kode === 'AI_GALAT' && /OpenAI ditolak/.test(e.message));
const putus = async () => { throw new Error('jaringan'); };
await assert.rejects(tanyaModel({ penyedia: 'groq', kunci: 'K' }, psn, 0.1, putus), /tidak merespons/);
assert.equal(PENYEDIA.length, 8);

});
