# EZM OTO

EZM OTO, otomotiv yedek parça kataloğu için Next.js App Router, React ve Supabase kullanan; GitHub üzerinden Vercel üzerinde yayınlanan bir web uygulamasıdır.

## Geliştirme

```bash
npm install
npm run dev
```

Uygulama `http://localhost:3000` adresinde açılır. Gerekli ortam değişkenlerini `.env.local` dosyasında tanımlayın (referans için [`.env.example`](./.env.example)).

## Mimari (GitHub + Supabase + Vercel)

- **GitHub:** Kaynak kod ve `main` dalına yapılan push'lar Vercel dağıtımını tetikler.
- **Supabase:** Veritabanı (`products`, `categories`, `brands`, `product_codes`, `product_vehicles`, `blog_posts`, `push_subscriptions`, `push_campaigns`, `site_analytics_events`), Storage (`product-images`, `blog-images`) ve Auth (`app_metadata.role = "admin"`).
- **Vercel:** Üretim barındırma, ISR önbelleği ve geo başlıkları (`x-vercel-ip-country`, `x-vercel-ip-city`).

## Güvenlik Notları

- Admin yetkisi yalnızca Supabase `app_metadata.role === "admin"` alanında doğrulanır (`user_metadata` dikkate alınmaz).
- `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PRIVATE_KEY` ve `GA_SERVICE_ACCOUNT_PRIVATE_KEY` yalnızca sunucuda tutulmalıdır; `NEXT_PUBLIC_` öneki eklemeyin.
- Blog içerikleri görüntülenmeden önce HTML sanitize işleminden geçirilir.

## Push bildirimlerini yapılandırma

Push bildirimleri, izin veren ziyaretçilere indirim ve duyuruları tarayıcı/cihaz bildirimi olarak gönderir. Gönderimleri admin panelindeki **Bildirimler** sayfasından yapabilirsiniz.

1. Supabase SQL Editor'da [`scripts/push-notifications.sql`](./scripts/push-notifications.sql) içeriğini çalıştırın.
2. VAPID anahtarlarını üretin:

   ```bash
   npx web-push generate-vapid-keys
   ```

3. `.env.local` ve Vercel Production ortam değişkenlerine ekleyin:

   ```env
   NEXT_PUBLIC_SITE_URL=https://ezmoto.com.tr
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   SUPABASE_SERVICE_ROLE_KEY=
   NEXT_PUBLIC_VAPID_PUBLIC_KEY=
   VAPID_PRIVATE_KEY=
   VAPID_SUBJECT=mailto:info@ezmoto.com.tr
   ```

## Site Analizi

Projede iki ölçüm katmanı bulunur:

1. **Birinci taraf site analitiği (`/api/pulse` → Supabase `site_analytics_events`):**
   - Sayfa görüntülemeleri, aramalar, WhatsApp tıklamaları, cihaz türü, yaklaşık şehir/ülke ve canlı ziyaretçi sayısını takip eder.
   - Admin panelindeki **Site Analizi** (`/admin/analiz`) sayfasında `get_site_analytics` RPC fonksiyonu ve TR saat dilimi (`Europe/Istanbul`) ile raporlanır.
   - IP başına rate-limit uygulanır ve 60 günden eski kayıtlar otomatik temizlenir.
   - `site_analytics_events` tablosu ve `get_site_analytics` fonksiyonu aktif olarak kullanıldığı için **silinmemelidir**.
2. **Google Analytics 4 (isteğe bağlı, çerez onayına bağlı):**
   - Yalnızca ziyaretçi çerez bandında **Kabul Et** seçerse yüklenir (`NEXT_PUBLIC_GA_MEASUREMENT_ID`).
   - GA4 raporlama API değişkenleri (`GA_PROPERTY_ID`, `GA_SERVICE_ACCOUNT_EMAIL`, `GA_SERVICE_ACCOUNT_PRIVATE_KEY`, `GA_HOSTNAME`) tanımlandığında `/api/admin/ga-analytics` üzerinden erişilir.

## Komutlar

```bash
npm run lint
npm run build
```
