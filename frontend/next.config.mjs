const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");

if (!API_URL) {
  throw new Error("NEXT_PUBLIC_API_URL belum diset");
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  images: {
    unoptimized: true,
    remotePatterns: [
      // R2 (ganti dengan hostname dari R2_PUBLIC_URL di backend,
      // misalnya cdn.domainmu.com atau pub-xxxx.r2.dev)
      {
        protocol: "https",
        hostname: "pub-58febafba0c5455a81ea6dfe772ba885.r2.dev",
        pathname: "/**",
      },
      // Supabase: biarkan sampai semua gambar lama sudah dipindah ke R2
      {
        protocol: "https",
        hostname: "wdivgrgyywklfwhwsxug.supabase.co",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "secuozclimrjcdcsxjtb.supabase.co",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "commons.wikimedia.org",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "upload.wikimedia.org",
        pathname: "/**",
      },
    ],
  },
  experimental: {
    agentFeedback: true,
    instantInsights: {
      validationLevel: "manual-warning",
    },
    proxyClientMaxBodySize: "50mb",
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/:path*` }];
  },
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
