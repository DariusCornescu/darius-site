import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The on-screen route indicator in `next dev` sits over the status bar.
  // Compile and runtime errors still show without it.
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
