import React from 'react';

export const metadata = {
  title: 'Çerez Politikası',
  description: 'EZM OTO yedek parça kataloğu web sitesi çerez politikası ve aydınlatma metni.',
  alternates: {
    canonical: '/cerez-politikasi',
  },
};

export default function CookiePolicyPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-12 md:py-20 text-gray-800">
      <h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
        Çerez Politikası
      </h1>
      <p className="mt-2 text-sm text-gray-500">
        Son Güncelleme: 25 Aralık 2026
      </p>

      <hr className="my-8 border-gray-200" />

      <div className="space-y-6 text-sm leading-relaxed">
        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">
            1. Çerez (Cookie) ve Yerel Depolama Nedir?
          </h2>
          <p>
            Çerezler ve yerel depolama kayıtları, bir web sitesini ziyaret ettiğinizde tarayıcınızda saklanan küçük metin bilgileridir. Bu kayıtlar, sitenin sağlıklı çalışması, tercihlerinizin hatırlanması ve katalog kullanımının iyileştirilmesi amacıyla kullanılır.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">
            2. Hangi Verileri Ne Amaçla İşliyoruz?
          </h2>
          <p className="mb-3">
            Sitemizde iki farklı ölçüm katmanı bulunmaktadır:
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong>Birinci taraf site istatistikleri (zorunlu güvenlik ve performans ölçümü):</strong> Katalog performansını, en çok görüntülenen ürün/kategorileri, arama sorgularını, cihaz türünü, yaklaşık şehir/ülke bilgisini ve WhatsApp sipariş bağlantısı tıklamalarını kendi Supabase altyapımızda kaydeder. Bu veriler reklam profillemesi için kullanılmaz ve üçüncü taraf reklam ağlarıyla paylaşılmaz. Yaklaşık konum çözümlemesi öncelikle barındırma sağlayıcısının (Vercel) başlıklarından yapılır; gerekirse şifreli (HTTPS) IP konum servisi kullanılabilir. Kayıtlar düzenli olarak (60 gün sonra) otomatik temizlenir.
            </li>
            <li>
              <strong>Google Analytics 4 (onaya bağlı):</strong> “Kabul Et” seçiminizden sonra Google Analytics 4 (GA4), site kullanımını ve trafik kaynaklarını ölçmek için devreye girer. “Reddet” seçerseniz GA4 yüklenmez.
            </li>
            <li>
              <strong>Tercih kaydı:</strong> “Kabul Et” veya “Reddet” seçiminiz tarayıcınızın yerel depolama alanında saklanır.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">
            3. Çerez Tercihlerinizi Nasıl Yönetebilirsiniz?
          </h2>
          <p className="mb-3">
            Google Analytics 4 tercihinizi ilk ziyarette çıkan bilgilendirme bandından belirleyebilirsiniz. Tercihi değiştirmek için tarayıcı depolama alanındaki site verilerini silebilirsiniz; sonraki ziyarette seçim bandı yeniden gösterilir.
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              Tarayıcı ayarlarınızdan site verilerini silebilir veya üçüncü taraf çerezlerini engelleyebilirsiniz.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">
            4. Push Bildirimleri
          </h2>
          <p className="mb-3">
            Bildirimler yalnızca ilgili düğme üzerinden izin veren ziyaretçilere gönderilir. Abonelik
            sırasında tarayıcının oluşturduğu cihaz bildirim adresi ve teknik anahtarlar, kampanya ve
            site duyurularını iletmek amacıyla Supabase altyapısında saklanır. Bildirim başlığı, mesajı
            ve bağlantısı tarayıcınızın push hizmeti üzerinden cihazınıza ulaştırılır.
          </p>
          <p>
            Bildirim aboneliğinizi site altındaki <strong>Bildirimleri Kapat</strong> düğmesiyle
            kaldırabilirsiniz. Abonelik kaldırıldığında kayıtlı cihaz adresi sistemimizden silinir.
            Tarayıcı veya cihaz ayarlarından bildirim iznini kapatmanız da mümkündür.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">
            5. İletişim
          </h2>
          <p>
            Çerez politikamız veya KVKK kapsamındaki haklarınızla ilgili her türlü soru, görüş ve talepleriniz için bizimle doğrudan web sitemizde yer alan iletişim kanalları üzerinden irtibata geçebilirsiniz.
          </p>
        </section>
      </div>
    </main>
  );
}
