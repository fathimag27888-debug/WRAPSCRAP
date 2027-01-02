import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@wrapscrap/ui', '@wrapscrap/config', '@wrapscrap/shared-types'],
};

export default nextConfig;
