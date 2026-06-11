import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';

const prisma = new PrismaClient();

interface SeedProduct {
  slug: string;
  title: string;
  description: string;
  price: number;
  stock: number;
}

interface SeedCategory {
  name: string;
  slug: string;
  products: SeedProduct[];
}

const CATALOG: SeedCategory[] = [
  {
    name: 'Ноутбуки',
    slug: 'laptops',
    products: [
      { slug: 'aerobook-14', title: 'AeroBook 14', description: 'Лёгкий ультрабук с экраном 14" и батареей на 18 часов.', price: 8_990_000, stock: 12 },
      { slug: 'probook-16-creator', title: 'ProBook 16 Creator', description: 'Мощный ноутбук для монтажа и 3D: 32 ГБ ОЗУ, дискретная графика.', price: 15_490_000, stock: 5 },
      { slug: 'gamerix-15', title: 'Gamerix 15', description: 'Игровой ноутбук со 165 Гц экраном и RGB-подсветкой.', price: 11_990_000, stock: 8 },
      { slug: 'officebook-13', title: 'OfficeBook 13', description: 'Компактный ноутбук для офиса и учёбы.', price: 5_490_000, stock: 20 },
    ],
  },
  {
    name: 'Смартфоны',
    slug: 'smartphones',
    products: [
      { slug: 'nova-x-pro', title: 'Nova X Pro', description: 'Флагман с камерой 200 Мп и зарядкой за 20 минут.', price: 9_990_000, stock: 15 },
      { slug: 'pixelite-9', title: 'Pixelite 9', description: 'Чистая ОС, 7 лет обновлений, отличные фото ночью.', price: 7_490_000, stock: 18 },
      { slug: 'budgetfone-se', title: 'BudgetFone SE', description: 'Надёжный смартфон на каждый день по доступной цене.', price: 2_290_000, stock: 30 },
      { slug: 'fold-ultra', title: 'Fold Ultra', description: 'Складной экран 7.6", режим ноутбука и стилус в комплекте.', price: 17_990_000, stock: 4 },
    ],
  },
  {
    name: 'Наушники',
    slug: 'headphones',
    products: [
      { slug: 'silentbeat-anc', title: 'SilentBeat ANC', description: 'Полноразмерные наушники с активным шумоподавлением.', price: 2_790_000, stock: 25 },
      { slug: 'airdots-mini', title: 'AirDots Mini', description: 'Компактные TWS-наушники с кейсом на 30 часов.', price: 990_000, stock: 40 },
      { slug: 'studiophone-pro', title: 'StudioPhone Pro', description: 'Студийные мониторные наушники с ровной АЧХ.', price: 4_490_000, stock: 10 },
      { slug: 'sportbuds-2', title: 'SportBuds 2', description: 'Спортивные наушники с защитой IP67 и креплением за ухо.', price: 1_490_000, stock: 22 },
    ],
  },
  {
    name: 'Клавиатуры',
    slug: 'keyboards',
    products: [
      { slug: 'mechkey-87', title: 'MechKey 87', description: 'Механическая клавиатура TKL на красных свитчах.', price: 1_890_000, stock: 14 },
      { slug: 'silenttype-low', title: 'SilentType Low', description: 'Низкопрофильная бесшумная клавиатура для офиса.', price: 1_290_000, stock: 17 },
      { slug: 'gamerboard-rgb', title: 'GamerBoard RGB', description: 'Игровая клавиатура с горячей заменой свитчей и RGB.', price: 2_490_000, stock: 9 },
      { slug: 'ergosplit-pro', title: 'ErgoSplit Pro', description: 'Эргономичная разделённая клавиатура для долгой работы.', price: 3_990_000, stock: 6 },
    ],
  },
  {
    name: 'Мыши',
    slug: 'mice',
    products: [
      { slug: 'lightmouse-58', title: 'LightMouse 58', description: 'Игровая мышь весом 58 грамм с сенсором 26K DPI.', price: 1_590_000, stock: 19 },
      { slug: 'ergotrack-vertical', title: 'ErgoTrack Vertical', description: 'Вертикальная мышь для здоровья запястья.', price: 1_190_000, stock: 13 },
      { slug: 'officeclick-silent', title: 'OfficeClick Silent', description: 'Бесшумная офисная мышь с тремя режимами подключения.', price: 690_000, stock: 35 },
      { slug: 'trackball-master', title: 'TrackBall Master', description: 'Трекбол с настраиваемыми кнопками и прецизионным сенсором.', price: 2_190_000, stock: 7 },
    ],
  },
  {
    name: 'Мониторы',
    slug: 'monitors',
    products: [
      { slug: 'ultraview-27-4k', title: 'UltraView 27 4K', description: 'IPS-монитор 27" 4K с покрытием 99% sRGB.', price: 4_990_000, stock: 11 },
      { slug: 'gamesync-24-240', title: 'GameSync 24 240Hz', description: 'Киберспортивный монитор 24" 240 Гц 1 мс.', price: 3_490_000, stock: 8 },
      { slug: 'widescreen-34', title: 'WideScreen 34', description: 'Изогнутый ультраширокий монитор 34" для работы и игр.', price: 6_490_000, stock: 5 },
      { slug: 'portable-16-oled', title: 'Portable 16 OLED', description: 'Портативный OLED-монитор 16" с питанием по USB-C.', price: 2_990_000, stock: 16 },
    ],
  },
];

const REVIEW_TEXTS = [
  'Отличный товар, полностью оправдал ожидания!',
  'Качество сборки на высоте, рекомендую.',
  'За свои деньги — одно из лучших предложений.',
  'Пользуюсь уже месяц, никаких нареканий.',
];

async function main(): Promise<void> {
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.review.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();

  const password = await hash('Password123', 10);
  const demo = await prisma.user.create({
    data: { email: 'demo@techshop.dev', password, name: 'Демо Пользователь' },
  });
  const anna = await prisma.user.create({
    data: { email: 'anna@techshop.dev', password, name: 'Анна' },
  });
  const reviewers = [demo, anna];

  let productIndex = 0;
  for (const categoryData of CATALOG) {
    const category = await prisma.category.create({
      data: { name: categoryData.name, slug: categoryData.slug },
    });
    for (const p of categoryData.products) {
      const product = await prisma.product.create({
        data: {
          ...p,
          imageUrl: `https://picsum.photos/seed/${p.slug}/800/600`,
          categoryId: category.id,
        },
      });
      for (let r = 0; r < 2; r += 1) {
        await prisma.review.create({
          data: {
            rating: 4 + ((productIndex + r) % 2),
            text: REVIEW_TEXTS[(productIndex + r) % REVIEW_TEXTS.length],
            productId: product.id,
            userId: reviewers[r % reviewers.length].id,
          },
        });
      }
      productIndex += 1;
    }
  }

  console.log(
    'Сидинг завершён: 6 категорий, 24 товара, 48 отзывов, 2 пользователя.',
  );
  console.log('Демо-доступ: demo@techshop.dev / Password123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
