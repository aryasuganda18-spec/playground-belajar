import test from 'node:test';
import assert from 'node:assert/strict';
import { susunPermintaan, ambilJawaban, galatStatus, urlKustom, tanyaModel, daftarModel, PENYEDIA } from '../supabase/functions/gerbang/penyedia.ts';
test('adapter penyedia AI: OpenRouter, Gemini, Claude, OpenAI, Groq, DeepSeek, Mistral, kustom', async () => {
const psn = [{ role: 'system', content: 'S' }, { role: 'user', content: 'U' }];
// OpenAI-compatible
for (const p of ['openrouter', 'groq', 'deepseek', 'mistral', 'cerebras']) if (p !== 'cerebras') { const r = susunPermintaan({ penyedia: p, kunci: 'K' }, psn, 0.3); assert.equal(r.headers.Authorization, 'Bearer K'); assert.equal(r.body.temperature, 0.3); assert.deepEqual(r.body.messages, psn); }
const orr = susunPermintaan({ penyedia: 'openrouter', kunci: 'K' }, psn, 0.1); assert.equal(orr.body.model, 'openrouter/free'); assert.equal('models' in orr.body, false);
const orm = susunPermintaan({ penyedia: 'openrouter', kunci: 'K', model: 'a:free, b:free' }, psn, 0.1); assert.equal(orm.body.model, 'a:free'); assert.equal(orm.body.models.length, 2);
assert.equal(susunPermintaan({ penyedia: 'cerebras', kunci: 'K', model: 'm' }, psn, 0.1).url, 'https://api.cerebras.ai/v1/chat/completions');
assert.equal(susunPermintaan({ penyedia: 'gemini', kunci: 'K' }, psn, 0.1).url.includes('gemini-flash-latest'), true);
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
assert.equal(PENYEDIA.length, 9);

  // ===== daftar model gratis =====
  const json = (j) => ({ ok: true, status: 200, json: async () => j });
  const orBalas = { data: [
    { id: 'openrouter/free', name: 'Free router', pricing: { prompt: '0', completion: '0' }, context_length: 200000 },
    { id: 'nvidia/nemotron:free', name: 'Nemotron (free)', pricing: { prompt: '0', completion: '0' }, context_length: 1000000, architecture: { input_modalities: ['text'], output_modalities: ['text'] } },
    { id: 'openai/gpt-x', name: 'GPT berbayar', pricing: { prompt: '0.000001', completion: '0.000002' } },
    { id: 'openrouter/auto', name: 'Auto', pricing: { prompt: '-1', completion: '-1' } },
    { id: 'foto/gambar:free', name: 'Gambar', pricing: { prompt: '0', completion: '0' }, architecture: { input_modalities: ['text'], output_modalities: ['image'] } }] };
  const orm2 = await daftarModel({ penyedia: 'openrouter', kunci: '' }, async () => json(orBalas));
  assert.deepEqual(orm2.model.map((m) => m.id), ['openrouter/free', 'nvidia/nemotron:free']);
  assert.equal(orm2.model[1].info, '1000K konteks');

  // Gemini: hanya model yang benar-benar menjawab dengan kunci ini yang tampil
  const gemList = { models: [
    { name: 'models/gemini-3.5-flash', displayName: 'Gemini 3.5 Flash', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.5-pro', displayName: 'Gemini 3.5 Pro', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-flash-lite-latest', displayName: 'Flash-Lite', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-embedding-001', supportedGenerationMethods: ['embedContent'] },
    { name: 'models/gemini-3.5-flash-preview-tts', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemma-3-27b-it', displayName: 'Gemma 3 27B', supportedGenerationMethods: ['generateContent'] }] };
  const gem = await daftarModel({ penyedia: 'gemini', kunci: 'GK' }, async (u, o) => {
    if (u.includes(':generateContent')) return /pro/.test(u) ? { ok: false, status: 429, json: async () => ({}) } : json({});
    assert.equal(o.headers['x-goog-api-key'], 'GK'); return json(gemList);
  });
  assert.deepEqual(gem.model.map((m) => m.id), ['gemini-flash-lite-latest', 'gemini-3.5-flash', 'gemma-3-27b-it']);
  await assert.rejects(daftarModel({ penyedia: 'gemini', kunci: 'GK' }, async (u) => (u.includes(':generateContent') ? { ok: false, status: 429, json: async () => ({}) } : json(gemList))), /Tidak ada model Gemini/);
  await assert.rejects(daftarModel({ penyedia: 'gemini', kunci: '' }), /Simpan kunci/);
  await assert.rejects(daftarModel({ penyedia: 'gemini', kunci: 'salah' }, async () => ({ ok: false, status: 400, json: async () => ({}) })), /Kunci API Gemini tidak valid/);
  const g5 = await daftarModel({ penyedia: 'gemini', kunci: 'K' }, async () => ({ ok: false, status: 503, json: async () => ({}) })); assert.equal(g5.sumber, 'cadangan');

  // Groq / Mistral / kustom
  const gq = await daftarModel({ penyedia: 'groq', kunci: 'K' }, async (u, o) => { assert.equal(u, 'https://api.groq.com/openai/v1/models'); assert.equal(o.headers.Authorization, 'Bearer K'); return json({ data: [{ id: 'llama-3.3-70b-versatile', context_window: 131072 }, { id: 'whisper-large-v3' }, { id: 'meta-llama/llama-guard-4-12b' }, { id: 'old', active: false }] }); });
  assert.deepEqual(gq.model.map((m) => m.id), ['llama-3.3-70b-versatile']);
  const ms = await daftarModel({ penyedia: 'mistral', kunci: 'K' }, async () => json({ data: [{ id: 'mistral-small-latest', capabilities: { completion_chat: true } }, { id: 'mistral-embed', capabilities: { completion_chat: false } }] }));
  assert.deepEqual(ms.model.map((m) => m.id), ['mistral-small-latest']);
  const kus = await daftarModel({ penyedia: 'custom', kunci: 'K', url: 'https://integrate.api.nvidia.com/v1' }, async (u) => { assert.equal(u, 'https://integrate.api.nvidia.com/v1/models'); return json({ data: [{ id: 'meta/llama-3.1-8b-instruct' }] }); });
  assert.equal(kus.model.length, 1);

  // Jaringan putus: pakai daftar perkiraan bila ada; kunci ditolak: tampilkan apa adanya
  const putus2 = async () => { throw new Error('jaringan'); };
  const cad = await daftarModel({ penyedia: 'groq', kunci: 'K' }, putus2); assert.equal(cad.sumber, 'cadangan'); assert.ok(cad.model.length >= 1);
  await assert.rejects(daftarModel({ penyedia: 'cerebras', kunci: 'K' }, putus2));
  await assert.rejects(daftarModel({ penyedia: 'groq', kunci: 'K' }, async () => ({ ok: false, status: 401, json: async () => ({}) })), /ditolak/);

});
