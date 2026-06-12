import { setDefaultResultOrder } from 'node:dns';
import type { NextConfig } from 'next';

// На машинах со сломанной IPv6-маршрутизацией серверные fetch внешних
// ресурсов (Google Fonts, picsum.photos) зависают: DNS отдаёт AAAA-записи
// первыми. Возвращаем порядок «сначала IPv4», как было до Node 17.
setDefaultResultOrder('ipv4first');

const nextConfig: NextConfig = {
  // Самодостаточная prod-сборка: .next/standalone содержит server.js
  // и минимум node_modules — то, что поедет в Docker-образ (глава 17).
  output: 'standalone',
  // В дереве каталогов есть и другие package-lock.json —
  // явно указываем Turbopack, что корень проекта здесь.
  turbopack: {
    root: __dirname,
  },
  // next/image оптимизирует только разрешённые внешние хосты —
  // иначе ошибка «hostname is not configured under images».
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'picsum.photos' }],
  },
};

export default nextConfig;
