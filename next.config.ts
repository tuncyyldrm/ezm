import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "erntysmhwfxkrtegirds.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },

  async redirects() {
    return [
      {
        source: "/urunler",
        destination: "/",
        permanent: true,
      },
      {
        source: "/urun/:path*",
        destination: "/product/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
