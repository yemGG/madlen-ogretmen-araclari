// Single serverless endpoint for the three tools.
// Prompts are built here (server-side) so the endpoint is not an open AI proxy.
// Provider: Google Gemini (GEMINI_API_KEY). Model can be overridden with GEMINI_MODEL.

const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const MAX_TEXT = 20000;          // characters of user text per request
const MAX_IMAGE_B64 = 6_000_000; // ~4.5 MB image

function clip(s, n = MAX_TEXT) {
  return String(s ?? "").slice(0, n);
}

const SYSTEM = `Sen Türkiye'deki ortaokul/lise öğretmenlerine yardım eden deneyimli bir ölçme-değerlendirme uzmanısın.
Her zaman Türkçe yaz. Sadece istenen JSON'u döndür, açıklama metni ekleme.
Öğrenci isimlerini sadece verildiği şekliyle kullan, uydurma veri ekleme.`;

function buildPrompt(task, p) {
  if (task === "misconceptions") {
    return {
      text: `Görev: Bir sınıfın tek bir soruya verdiği cevapları incele ve kavram yanılgılarını bul.

Soru: ${clip(p.question, 2000)}
Doğru cevap / beklenen cevap: ${clip(p.answer, 1000)}
Sınıf seviyesi / ders: ${clip(p.level, 200)}

Öğrenci cevapları (her satır: isim: cevap veya sadece cevap):
${clip(p.responses)}

Şunu döndür (JSON):
{
  "ozet": "Sınıfın genel durumu, 2 cümle",
  "dogru_sayisi": sayı,
  "toplam": sayı,
  "yanilgilar": [
    {
      "baslik": "Kısa yanılgı adı (ör. 'Kütle ile ağırlığı karıştırma')",
      "aciklama": "Öğrenci muhtemelen neden böyle düşünüyor, 1-2 cümle",
      "ogrenciler": ["isim veya cevabın kısa hali"],
      "ornek_cevap": "Bu gruptan tipik bir cevap",
      "ders_etkinligi": "Bu yanılgıyı düzeltmek için sınıfta 5 dakikalık somut bir etkinlik",
      "kontrol_sorusu": "Yanılgının düzelip düzelmediğini ölçecek kısa bir soru"
    }
  ],
  "dogru_ama_eksik": ["Doğru ama eksik/yüzeysel cevap verenler, varsa"]
}
Yanılgıları öğrenci sayısına göre büyükten küçüğe sırala. En fazla 5 yanılgı.`,
    };
  }

  if (task === "grade") {
    return {
      text: `Görev: Açık uçlu bir soruya verilen öğrenci cevaplarını rubriğe göre puanla.

Soru: ${clip(p.question, 2000)}
Maksimum puan: ${Number(p.max) || 5}
Rubrik / beklenen cevap:
${clip(p.rubric, 3000)}

Öğrenci cevapları (her satır: isim: cevap):
${clip(p.responses)}

Her öğrenci için şunu döndür (JSON):
{
  "sonuclar": [
    {
      "ogrenci": "isim",
      "puan": sayı (0 ile maksimum arasında, yarım puan olabilir),
      "gerekce": "Rubriğe atıfla tek cümle: neden bu puan",
      "ogrenciye_not": "Öğrenciye yazılacak 1 cümlelik yapıcı geri bildirim (sen dili)",
      "guven": "yuksek" | "orta" | "dusuk"
    }
  ]
}
Kurallar: Rubrikte olmayan bir şart uydurma. Bilimsel olarak doğru ama rubrikteki örnekten farklı cevapları cezalandırma.
Cevap belirsiz, çok kısa veya konu dışıysa güveni "dusuk" yap ki öğretmen kontrol etsin.`,
    };
  }

  if (task === "worksheet") {
    return {
      text: `Görev: Fotoğraftaki çalışma kağıdını/sınav kağıdını dijital bir quize çevir.

${p.note ? "Öğretmenin notu: " + clip(p.note, 500) : ""}

Kağıttaki her soruyu sırasıyla çıkar. Öğrencinin el yazısını (varsa) YOK SAY, sadece basılı soruları al.
Şunu döndür (JSON):
{
  "baslik": "Kağıdın başlığı",
  "sinif_ders": "Tahmini sınıf ve ders",
  "sorular": [
    {
      "tip": "coktan_secmeli" | "acik_uclu" | "dogru_yanlis" | "bosluk_doldurma",
      "soru": "Soru metni",
      "secenekler": ["A şıkkı metni", "B ..."] (sadece çoktan seçmelide, harfsiz),
      "dogru_cevap": "Doğru cevabın metni (çoktan seçmelide şık metni)",
      "aciklama": "Doğru cevabın kısa açıklaması, öğrenciye gösterilecek",
      "puan": sayı (kağıtta yazıyorsa, yoksa null)
    }
  ],
  "okunamayan": "Okunamayan veya emin olmadığın kısım varsa kısaca, yoksa boş"
}`,
      image: p.image,
    };
  }
  return null;
}

async function callGemini({ text, image }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw Object.assign(new Error("Sunucuda API anahtarı tanımlı değil."), { status: 500 });

  const parts = [{ text }];
  if (image) {
    const m = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(image);
    if (!m) throw Object.assign(new Error("Görsel okunamadı."), { status: 400 });
    if (m[2].length > MAX_IMAGE_B64) throw Object.assign(new Error("Görsel çok büyük (en fazla ~4 MB)."), { status: 413 });
    parts.push({ inline_data: { mime_type: m[1], data: m[2] } });
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: "user", parts }],
      generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
    }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = data?.error?.message || `Yapay zekâ servisi hata verdi (${r.status}).`;
    throw Object.assign(new Error(msg), { status: 502 });
  }
  const out = data?.candidates?.[0]?.content?.parts?.map((x) => x.text || "").join("") || "";
  try {
    return JSON.parse(out);
  } catch {
    const s = out.indexOf("{"), e = out.lastIndexOf("}");
    if (s >= 0 && e > s) return JSON.parse(out.slice(s, e + 1));
    throw Object.assign(new Error("Yapay zekâ beklenen formatta cevap vermedi, tekrar deneyin."), { status: 502 });
  }
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Sadece POST." });
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const prompt = buildPrompt(body.task, body.payload || {});
    if (!prompt) return res.status(400).json({ error: "Bilinmeyen işlem." });
    const result = await callGemini(prompt);
    return res.status(200).json({ ok: true, result });
  } catch (e) {
    return res.status(e.status || 500).json({ error: e.message || "Beklenmeyen hata." });
  }
};
