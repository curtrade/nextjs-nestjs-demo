import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // В дереве каталогов есть и другие package-lock.json —
  // явно указываем Turbopack, что корень проекта здесь.
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
