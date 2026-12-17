# Öğretmen Araçları – AI destekli 3 mini ürün

Madlen Growth case study için hazırlandı.

- **/yanilgi** – Kavram Yanılgısı Dedektörü: sınıf cevaplarını yanılgılara göre gruplar, 5 dk telafi etkinliği önerir.
- **/puanla** – Gerekçeli Açık Uçlu Puanlayıcı: rubriğe göre puan önerisi, gerekçe, güven etiketi; öğretmen onayı ve CSV.
- **/tara** – Kağıttan Dijital Quiz: çalışma kağıdı fotoğrafından düzenlenebilir quiz.

Stack: statik HTML/CSS/JS (`public/`) + Vercel serverless fonksiyonu (`api/ai.js`) → Google Gemini.
Ortam değişkenleri: `GEMINI_API_KEY` (zorunlu), `GEMINI_MODEL` (isteğe bağlı, varsayılan `gemini-2.5-flash`).

— Yunus Emre Güneş

Canlı: https://madlen-ogretmen-araclari.vercel.app
