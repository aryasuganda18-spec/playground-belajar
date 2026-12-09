// Satu antarmuka untuk banyak penyedia AI: OpenRouter, Gemini, Claude (Anthropic), OpenAI, Groq, DeepSeek, Mistral,
// dan alamat OpenAI-compatible apa pun (mode "custom": Together, Fireworks, Ollama di server sendiri, dll.).
export type Pesan = { role: "system" | "user"; content: string };
export type Konfig = { penyedia: string; kunci: string; model?: string; url?: string };
export type Permintaan = { url: string; headers: Record<string, string>; body: Record<string, unknown> };

export const PENYEDIA = ["openrouter", "gemini", "groq", "cerebras", "mistral", "openai", "anthropic", "deepseek", "custom"];
export const NAMA: Record<string, string> = { openrouter: "OpenRouter", gemini: "Google Gemini", anthropic: "Claude (Anthropic)", openai: "OpenAI", groq: "Groq", cerebras: "Cerebras", deepseek: "DeepSeek", mistral: "Mistral", custom: "Alamat kustom" };
// Model bawaan hanya titik awal; admin dapat menggantinya di menu Atur bila penyedia mengubah daftar modelnya.
export const MODEL_BAWAAN: Record<string, string> = {
  openrouter: "openrouter/free", gemini: "gemini-flash-latest", anthropic: "claude-haiku-5-5",
  openai: "gpt-4o-mini", groq: "llama-3.3-70b-versatile", cerebras: "", deepseek: "deepseek-chat", mistral: "mistral-small-latest", custom: "",
};
const URL_OPENAI: Record<string, string> = {
  openrouter: "https://openrouter.ai/api/v1/chat/completions", openai: "https://api.openai.com/v1/chat/completions",
  groq: "https://api.groq.com/openai/v1/chat/completions", cerebras: "https://api.cerebras.ai/v1/chat/completions", deepseek: "https://api.deepseek.com/chat/completions", mistral: "https://api.mistral.ai/v1/chat/completions",
};

export class GalatPenyedia extends Error {
  kode: string;
  status?: number;
  constructor(kode: string, pesan: string, status?: number) { super(pesan); this.kode = kode; this.status = status; }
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
  if (status === 401 || status === 403) return new GalatPenyedia("AI_GALAT", `Kunci API ${n} ditolak. Admin: periksa kunci di menu Atur.`, status);
  if (status === 404) return new GalatPenyedia("AI_GALAT", `Model atau alamat ${n} tidak ditemukan. Admin: periksa nama model di menu Atur.`, status);
  if (status === 400 || status === 422) return new GalatPenyedia("AI_GALAT", `${n} menolak permintaan (kode ${status}). Biasanya nama model salah. Admin: periksa di menu Atur.`, status);
  if (status === 429) return new GalatPenyedia("AI_SIBUK", `${n} sedang sibuk atau kuota habis. Coba lagi sebentar.`, status);
  return new GalatPenyedia("AI_GALAT", `${n} bermasalah (kode ${status}). Coba lagi nanti.`, status);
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

// ===== Daftar model gratis =====
export type ModelGratis = { id: string; nama: string; info?: string };
export type HasilModel = { model: ModelGratis[]; sumber: "langsung" | "cadangan"; catatan?: string };

// Hanya dipakai bila daftar langsung gagal dimuat; nama model gratis sering berganti, jadi ini sekadar perkiraan
const CADANGAN: Record<string, ModelGratis[]> = {
  openrouter: [{ id: "openrouter/free", nama: "Pilih otomatis model gratis yang tersedia" }],
  gemini: [{ id: "gemini-flash-latest", nama: "Gemini Flash (versi terbaru)" }, { id: "gemini-flash-lite-latest", nama: "Gemini Flash-Lite (paling ringan)" }],
  groq: [{ id: "llama-3.3-70b-versatile", nama: "Llama 3.3 70B" }, { id: "llama-3.1-8b-instant", nama: "Llama 3.1 8B (cepat)" }],
  mistral: [{ id: "mistral-small-latest", nama: "Mistral Small (versi terbaru)" }],
};
const konteks = (n?: number) => (n ? `${Math.round(n / 1000)}K konteks` : undefined);

// deno-lint-ignore no-explicit-any
type Peta = any;

export async function daftarModel(k: Konfig, pengambil: typeof fetch = fetch): Promise<HasilModel> {
  const ambil = async (url: string, headers: Record<string, string> = {}): Promise<Peta> => {
    const r = await pengambil(url, { headers, signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw galatStatus(k.penyedia, r.status);
    return await r.json();
  };
  const perlu = () => { if (!k.kunci) throw new GalatPenyedia("AI_GALAT", "Simpan kunci API penyedia ini dulu, baru muat daftar model."); };
  try {
    if (k.penyedia === "openrouter") {
      // OpenRouter menandai harga lewat API; model gratis berharga 0 untuk prompt dan jawaban
      const d = await ambil("https://openrouter.ai/api/v1/models");
      const teksSaja = (m: Peta) => (!m.architecture?.input_modalities || m.architecture.input_modalities.includes("text")) && (!m.architecture?.output_modalities || m.architecture.output_modalities.includes("text"));
      const gratis: ModelGratis[] = (d.data ?? []).filter((m: Peta) => m?.pricing && Number(m.pricing.prompt) === 0 && Number(m.pricing.completion) === 0 && teksSaja(m))
        .map((m: Peta) => ({ id: m.id, nama: m.name ?? m.id, info: konteks(m.context_length) }));
      gratis.sort((a, b) => (a.id === "openrouter/free" ? -1 : b.id === "openrouter/free" ? 1 : a.nama.localeCompare(b.nama)));
      if (!gratis.some((m) => m.id === "openrouter/free")) gratis.unshift(...CADANGAN.openrouter);
      return { model: gratis, sumber: "langsung" };
    }
    if (k.penyedia === "gemini") {
      perlu();
      // Daftar model Gemini tidak menandai mana yang gratis, jadi tiap kandidat diuji dengan satu permintaan kecil memakai kunci Anda
      const h = { "x-goog-api-key": k.kunci };
      let d: Peta;
      try { d = await ambil("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", h); }
      catch (e) {
        // Gemini menjawab 400 untuk kunci yang tidak valid
        if (e instanceof GalatPenyedia && e.status === 400) throw new GalatPenyedia("AI_GALAT", "Kunci API Gemini tidak valid. Periksa apakah kunci ditempel lengkap (biasanya diawali AIza).", 400);
        throw e;
      }
      const urut = (id: string) => (/flash-lite/.test(id) ? 0 : /flash/.test(id) ? 1 : /gemma/.test(id) ? 2 : 3);
      const calon: ModelGratis[] = (d.models ?? [])
        .filter((m: Peta) => (m.supportedGenerationMethods ?? []).includes("generateContent") && /^models\/(gemini|gemma)/.test(m.name) && !/tts|image|embed|live|audio|robotics|computer|native|aqa/.test(m.name))
        .map((m: Peta) => ({ id: String(m.name).replace(/^models\//, ""), nama: m.displayName ?? m.name }));
      calon.sort((a, b) => urut(a.id) - urut(b.id) || a.id.localeCompare(b.id));
      const uji = calon.slice(0, 12), jalan: ModelGratis[] = [];
      for (let i = 0; i < uji.length; i += 4) {
        await Promise.all(uji.slice(i, i + 4).map(async (m) => {
          try {
            const r = await pengambil(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m.id)}:generateContent`, { method: "POST", headers: { ...h, "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Balas: OK" }] }], generationConfig: { maxOutputTokens: 16 } }), signal: AbortSignal.timeout(20000) });
            if (r.ok) jalan.push({ ...m, info: "terbukti jalan dengan kunci Anda" });
          } catch { /* dilewati */ }
        }));
      }
      jalan.sort((a, b) => urut(a.id) - urut(b.id) || a.id.localeCompare(b.id));
      if (!jalan.length) throw new GalatPenyedia("AI_GALAT", "Tidak ada model Gemini yang bisa dipakai dengan kunci ini. Kemungkinan kuota gratis sedang habis, kunci salah, atau wilayah belum didukung.");
      return { model: jalan, sumber: "langsung", catatan: "Hanya model yang berhasil menjawab dengan kunci Anda yang ditampilkan." };
    }
    // Penyedia bergaya OpenAI: Groq, Cerebras, Mistral, dan alamat kustom
    perlu();
    const dasar = (k.penyedia === "custom" ? urlKustom(k.url || "") : URL_OPENAI[k.penyedia]).replace(/\/chat\/completions$/, "");
    if (!dasar) throw new GalatPenyedia("AI_GALAT", "Penyedia tidak dikenal.");
    const d = await ambil(dasar + "/models", { Authorization: `Bearer ${k.kunci}` });
    const buang = k.penyedia === "groq" ? /whisper|tts|guard|playai|orpheus|embed|safeguard/ : k.penyedia === "mistral" ? /embed|moderation|ocr|voxtral|transcri/ : /embed|whisper|tts/;
    const model: ModelGratis[] = (d.data ?? []).filter((m: Peta) => m?.id && !buang.test(m.id) && m.active !== false && m.capabilities?.completion_chat !== false)
      .map((m: Peta) => ({ id: m.id, nama: m.id, info: konteks(m.context_window ?? m.max_context_length ?? m.context_length) }));
    model.sort((a, b) => a.id.localeCompare(b.id));
    if (!model.length) throw new GalatPenyedia("AI_GALAT", "Penyedia tidak mengembalikan model apa pun.");
    return { model, sumber: "langsung", catatan: k.penyedia === "custom" ? "Periksa sendiri apakah model ini gratis di penyedia Anda." : "Tersedia di tingkat gratis dengan batas permintaan." };
  } catch (e) {
    // Galat yang jelas (kunci salah, belum ada kunci, kuota, model kosong): tampilkan apa adanya.
    // Hanya gangguan jaringan atau penyedia error (5xx) yang memakai daftar perkiraan.
    if (e instanceof GalatPenyedia && !(e.status && e.status >= 500)) throw e;
    if (CADANGAN[k.penyedia]) return { model: CADANGAN[k.penyedia], sumber: "cadangan", catatan: "Daftar langsung gagal dimuat. Ini daftar perkiraan; tekan Tes koneksi untuk memastikan." };
    throw e instanceof GalatPenyedia ? e : new GalatPenyedia("AI_GALAT", "Gagal memuat daftar model dari penyedia.");
  }
}
