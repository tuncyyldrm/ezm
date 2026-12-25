import { MetadataRoute } from 'next';
import { getBaseUrl } from '@/lib/site';
import { categoryService, supabase } from '@/lib/supabase';

export const revalidate = 86400; // 24 saat önbellek (86400 saniye)

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getBaseUrl();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/blog`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/hakkimizda`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/iletisim`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${baseUrl}/cerez-politikasi`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
  ];

  try {
    // 1. Kategorileri Çek
    const categories = await categoryService.getAll();
    const categoryRoutes: MetadataRoute.Sitemap = (categories || [])
      .filter((category) => category.slug && category.is_active !== false)
      .map((category) => ({
        url: `${baseUrl}/${encodeURIComponent(category.slug)}`,
        lastModified: category.updated_at ? new Date(category.updated_at) : new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      }));

    // 2. Blog Yazılarını Çek
    const { data: blogPosts } = await supabase
      .from('blog_posts')
      .select('slug, updated_at, published_at')
      .eq('is_published', true);

    const blogRoutes: MetadataRoute.Sitemap = (blogPosts || [])
      .filter((post) => post.slug)
      .map((post) => ({
        url: `${baseUrl}/blog/${encodeURIComponent(post.slug)}`,
        lastModified: post.updated_at ? new Date(post.updated_at) : (post.published_at ? new Date(post.published_at) : new Date()),
        changeFrequency: 'weekly',
        priority: 0.7,
      }));

    // 2. TÜM Ürünleri Sayfalayarak Çek (Supabase 1000 limitini aşmak için)
    type ProductRouteItem = {
      sku: string;
      created_at?: string | null;
    };

    let allProducts: ProductRouteItem[] = [];
    let page = 0;
    const pageSize = 1000; // Her istekte çekilecek maksimum satır sayısı
    let hasMore = true;

    while (hasMore) {
      const from = page * pageSize;
      const to = from + pageSize - 1;

      const { data: products, error } = await supabase
        .from('products')
        .select('sku, created_at')
        .eq('is_active', true)
        .range(from, to);

      if (error) throw error;

      if (products && products.length > 0) {
        allProducts = [...allProducts, ...products];
        // Eğer gelen veri pageSize'dan azsa, çekilecek başka ürün kalmamıştır
        if (products.length < pageSize) {
          hasMore = false;
        } else {
          page++;
        }
      } else {
        hasMore = false;
      }
    }

    // 3. Ürün Sayfalarını Formatla
    const productRoutes: MetadataRoute.Sitemap = allProducts
      .filter((product) => product.sku)
      .map((product) => ({
        url: `${baseUrl}/product/${encodeURIComponent(product.sku)}`, // Karışık/büyük/küçük harf orijinal SKU
        lastModified: product.created_at ? new Date(product.created_at) : new Date(),
        changeFrequency: 'weekly',
        priority: 0.6,
      }));

    return [...staticRoutes, ...categoryRoutes, ...blogRoutes, ...productRoutes];

  } catch (error) {
    console.error('Sitemap üretilirken hata oluştu:', error);
    return staticRoutes;
  }
}