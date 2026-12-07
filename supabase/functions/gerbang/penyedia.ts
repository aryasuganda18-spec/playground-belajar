// Satu antarmuka untuk banyak penyedia AI: OpenRouter, Gemini, Claude (Anthropic), OpenAI, Groq, DeepSeek, Mistral,
// dan alamat OpenAI-compatible apa pun (mode "custom": Together, Fireworks, Ollama di server sendiri, dll.).
export type Pesan = { role: "system" | "user"; content: string };
export type Konfig = { penyedia: string; kunci: string; model?: string; url?: string };
export type Permintaan = { url: string; headers: Record<string, string>; body: Record<string, unknown> };

export const PENYEDIA = ["openrouter", "gemini", "anthropic", "openai", "groq", "deepseek", "mistral", "custom"];
export const NAMA: Record<string, string> = { openrouter: "OpenRouter", gemini: "Google Gemini", anthropic: "Claude (Anthropic)", openai: "OpenAI", groq: "Groq", deepseek: "DeepSeek", mistral: "Mistral", custom: "Alamat kustom" };
// Model bawaan hanya titik awal; admin dapat menggantinya di menu Atur bila penyedia mengubah daftar modelnya.
export const MODEL_BAWAAN: Record<string, string> = {
  openrouter: "openrouter/free,meta-llama/llama-3.3-70b-instruct:free", gemini: "gemini-2.5-flash", anthropic: "claude-haiku-5-5",
  openai: "gpt-4o-mini", groq: "llama-3.3-70b-versatile", deepseek: "deepseek-chat", mistral: "mistral-small-latest", custom: "",
};
const URL_OPENAI: Record<string, string> = {
  openrouter: "https://openrouter.ai/api/v1/chat/completions", openai: "https://api.openai.com/v1/chat/completions",
  groq: "https://api.groq.com/openai/v1/chat/completions", deepseek: "https://api.deepseek.com/chat/completions", mistral: "https://api.mistral.ai/v1/chat/completions",
};

export class GalatPenyedia extends Error {
  kode: string;
  constructor(kode: string, pesan: string) { super(pesan); this.kode = kode; }
}

// Alamat kustom harus https dan bukan alamat internal (mencegah server ini dipakai menembak jaringan dalam)
export function urlKustom(u: string): string {
  let x: URL;
  try { x = new URL(u); } catch { throw new GalatPenyedia("AI_GALAT", "Alamat penyedia kustom tidak valid."); }
  const h = x.hostname.toLowerCase();
  if (x.protocol !== "https:" || h === "localhost" || /^[\d.]+$/.test(h) || h.includes(":") || /\.(local|internal|lan)$/.test(h)) throw new GalatPenyedia("AI_GALAT", "Alamat penyedia kustom harus https dan berupa nama domain publik.");
  const bersih = x.origin + x.pathname.replace(/\/+$/, "");
  return /\/chat\/completions$/.test(bersih) ? bersih : bersih + "/chat/completions";
}

export function susunPermintaan(k: Konfig, pesan: Pesan[], suhu: number): Permintaan {
  const model = (k.model || MODEL_BAWAAN[k.penyedia] || "").trim();
  if (!model) throw new GalatPenyedia("AI_GALAT", "Nama model belum diisi. Admin: isi di menu Atur, bagian AI.");
  const sistem = pesan.filter((p) => p.role === "system").map((p) => p.content).join("\n");
  const pengguna = pesan.filter((p) => p.role === "user").map((p) => p.content).join("\n\n");

  if (k.penyedia === "gemini") {
    const nama = model.replace(/^models\//, "");
    return {
      url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(nama)}:generateContent`,
      headers: { "Content-Type": "application/json", "x-goog-api-key": k.kunci },
      body: { ...(sistem ? { systemInstruction: { parts: [{ text: sistem }] } } : {}), contents: [{ role: "user", parts: [{ text: pengguna }] }], generationConfig: { temperature: suhu } },
    };
  }
  if (k.penyedia === "anthropic") {
    // temperature sengaja tidak dikirim: sebagian model Claude terbaru menolaknya
    return {
      url: "https://api.anthropic.com/v1/messages",
      headers: { "Content-Type": "application/json", "x-api-key": k.kunci, "anthropic-version": "2023-06-01" },
      body: { model, max_tokens: 2048, ...(sistem ? { system: sistem } : {}), messages: [{ role: "user", content: pengguna }] },
    };
  }
  const url = k.penyedia === "custom" ? urlKustom(k.url || "") : URL_OPENAI[k.penyedia];
  if (!url) throw new GalatPenyedia("AI_GALAT", "Penyedia AI tidak dikenal.");
  const daftar = model.split(",").map((m) => m.trim()).filter(Boolean);
  const body: Record<string, unknown> = { model: daftar[0], messages: pesan };
  if (k.penyedia === "openrouter" && daftar.length > 1) body.models = daftar;
  if (k.penyedia !== "openai") body.temperature = suhu; // model OpenAI terbaru hanya menerima suhu bawaan
  return { url, headers: { "Content-Type": "application/json", Authorization: `Bearer ${k.kunci}`, ...(k.penyedia === "openrouter" ? { "X-Title": "Playground Belajar SMP Sains Lombok" } : {}) }, body };
}

// deno-lint-ignore no-explicit-any
export function ambilJawaban(penyedia: string, d: any): string {
  let t: unknown;
  if (penyedia === "gemini") t = (d?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
  else if (penyedia === "anthropic") t = (d?.content ?? []).filter((b: { type: string }) => b.type === "text").map((b: { text: string }) => b.text).join("");
  else {
    const c = d?.choices?.[0]?.message?.content;
    t = Array.isArray(c) ? c.map((x: { text?: string }) => x.text ?? "").join("") : c;
  }
  const s = String(t ?? "").trim();
  if (!s) throw new GalatPenyedia("AI_GALAT", "AI mengembalikan jawaban kosong (mungkin diblokir filter penyedia).");
  return s;
}

export function galatStatus(penyedia: string, status: number): GalatPenyedia {
  const n = NAMA[penyedia] ?? penyedia;
  if (status === 401 || status === 403) return new GalatPenyedia("AI_GALAT", `Kunci API ${n} ditolak. Admin: periksa kunci di menu Atur.`);
  if (status === 404) return new GalatPenyedia("AI_GALAT", `Model atau alamat ${n} tidak ditemukan. Admin: periksa nama model di menu Atur.`);
  if (status === 400 || status === 422) return new GalatPenyedia("AI_GALAT", `${n} menolak permintaan (kode ${status}). Biasanya nama model salah. Admin: periksa di menu Atur.`);
  if (status === 429) return new GalatPenyedia("AI_SIBUK", `${n} sedang sibuk atau kuota habis. Coba lagi sebentar.`);
  return new GalatPenyedia("AI_GALAT", `${n} bermasalah (kode ${status}). Coba lagi nanti.`);
}

export async function tanyaModel(k: Konfig, pesan: Pesan[], suhu: number, pengambil: typeof fetch = fetch): Promise<string> {
  const r = susunPermintaan(k, pesan, suhu);
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 55000);
  let res: Response;
  try { res = await pengambil(r.url, { method: "POST", headers: r.headers, body: JSON.stringify(r.body), signal: ctl.signal }); }
  catch { throw new GalatPenyedia("AI_GALAT", "AI tidak merespons. Coba lagi."); }
  finally { clearTimeout(t); }
  if (!res.ok) throw galatStatus(k.penyedia, res.status);
  return ambilJawaban(k.penyedia, await res.json().catch(() => null));
}
