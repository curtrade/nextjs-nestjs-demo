import { notFound } from 'next/navigation';
import { ApiError } from '@/lib/api/client';
import { getProduct } from '@/lib/api/products';
import type { ProductDetail } from '@/lib/api/types';
import { QuickView } from '@/components/product/quick-view';
import { Modal } from '@/components/ui/modal';

// (.)products/[slug] перехватывает клиентскую навигацию на /products/[slug]
// и рендерит модалку ПОВЕРХ текущей страницы. Прямой заход или F5 по тому же
// URL отдаёт обычную полную страницу товара.
export default async function ProductQuickViewModal({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let product: ProductDetail;
  try {
    product = await getProduct(slug);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }

  return (
    <Modal>
      <QuickView product={product} />
    </Modal>
  );
}
