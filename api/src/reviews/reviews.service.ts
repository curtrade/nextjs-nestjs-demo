import { Injectable, NotFoundException } from '@nestjs/common';
import { Product } from '@prisma/client';
import { AppConfiguration } from '../app.configuration';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReviewDto } from './dto/create-review.dto';

@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfiguration,
  ) {}

  async findByProductSlug(slug: string) {
    const product = await this.ensureProduct(slug);
    // Учебная задержка: делает видимым стриминг через <Suspense> на фронтенде
    await this.delay();
    return this.prisma.review.findMany({
      where: { productId: product.id },
      include: { user: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(slug: string, userId: string, dto: CreateReviewDto) {
    const product = await this.ensureProduct(slug);
    // Та же форма ответа, что у findByProductSlug: тип Review с автором —
    // клиенту не нужен повторный GET ради имени.
    return this.prisma.review.create({
      data: { ...dto, productId: product.id, userId },
      include: { user: { select: { id: true, name: true } } },
    });
  }

  private async ensureProduct(slug: string): Promise<Product> {
    const product = await this.prisma.product.findUnique({ where: { slug } });
    if (!product) {
      throw new NotFoundException('Товар не найден');
    }
    return product;
  }

  private delay(): Promise<void> {
    const ms = this.config.reviewsDelayMs;
    return ms > 0
      ? new Promise((resolve) => setTimeout(resolve, ms))
      : Promise.resolve();
  }
}
