/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'ik.imagekit.io',
      },
    ],
  },
  experimental: {
    serverComponentsExternalPackages: ['mongoose'],
  },
  env: {
    AUTH_SECRET: process.env.AUTH_SECRET || 'shop-dashboard-secret-change-me',
  },
};

export default nextConfig;
