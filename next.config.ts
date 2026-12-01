import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Plain static files: host on Vercel, Netlify, GitHub Pages or any web server.
  output: "export",
  // Set NEXT_PUBLIC_BASE_PATH=/repo-name when hosting under a sub-path (e.g. GitHub Pages).
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  trailingSlash: true,
};

export default nextConfig;
