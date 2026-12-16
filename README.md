# Sporum — Kişisel Antrenman & Beslenme Takip Uygulaması

Vite + React + TypeScript + Tailwind CSS + Firebase (Auth & Offline Firestore) ile geliştirilmiş, mobil (PWA) ve masaüstü uyumlu kişisel spor ve beslenme takip uygulaması.

## Özellikler
- **Offline-First Firestore:** `persistentLocalCache` ile spor salonunda internet çekmese bile set ve öğün kayıtları anında yerel önbelleğe yazılır, bağlantı gelince otomatik senkronize olur.
- **Aktif Antrenman & Progresif Yükleme:** 5 günlük Push / Pull / Legs programı varsayılan olarak gelir. Her sette önceki antrenmanın ağırlık ve tekrar değerini gösterir (`Önceki: 70kg × 10`), tek dokunuşla kopyalar ve set tamamlandığında Web Audio API bildirimli Dinlenme Sayacı başlatır.
- **Beslenme & Kilo Takibi:** Kalori, Protein, Karbonhidrat ve Yağ hedefleri için canlı doluluk çubukları, tek tıkla eklenen Sabit Öğünler ve günlük sabah kilosu kaydı.
- **Analiz & Grafikler:** Recharts ile hareket bazlı Maksimum Ağırlık, Tahmini 1RM (Epley formülü), Toplam Hacim ve Kalori-Kilo korelasyon grafikleri.
- **JSON Yedekleme:** Tüm kullanıcı verilerini tek tıkla `.json` dosyası olarak dışa aktarma.

---

## 1. Firebase Konsol Kurulumu

1. [Firebase Console](https://console.firebase.google.com/) üzerinden yeni bir proje oluşturun.
2. **Authentication → Sign-in method** bölümünden:
   - **Email/Password** sağlayıcısını etkinleştirin.
   - **Google** sağlayıcısını etkinleştirin.
   - **Settings → Authorized domains** listesine GitHub Pages alan adınızı (ör. `kullaniciadi.github.io`) ekleyin.
3. **Firestore Database** oluşturun (Production mode önerilir) ve **Rules** sekmesine aşağıdaki güvenlik kuralını yapıştırın:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

4. **Project Settings → General → Your apps** altından Web uygulaması ekleyin ve `firebaseConfig` değerlerini alın.

---

## 2. Yerel Geliştirme (Local Development)

```bash
cp .env.example .env
# .env dosyasını Firebase bilgilerinizle doldurun
npm install
npm run dev
```

---

## 3. GitHub Pages & GitHub Secrets Ayarları

1. GitHub reponuzda **Settings → Pages → Build and deployment → Source** seçeneğini **GitHub Actions** olarak ayarlayın.
2. **Settings → Secrets and variables → Actions → New repository secret** üzerinden şu 6 secret'ı tanımlayın:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
3. `main` branch'ine her push yaptığınızda `.github/workflows/deploy.yml` otomatik olarak projeyi derleyip GitHub Pages'e yayınlayacaktır.
