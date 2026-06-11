import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Order, OrderItem } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';

type OrderWithItems = Order & { items: OrderItem[] };

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  create(userId: string, dto: CreateOrderDto): Promise<OrderWithItems> {
    // Интерактивная транзакция: чтение корзины, создание заказа
    // со снапшотами цен и удаление корзины — атомарно
    return this.prisma.$transaction(async (tx) => {
      const cart = await tx.cart.findUnique({
        where: { id: dto.cartId },
        include: { items: { include: { product: true } } },
      });
      if (!cart) {
        throw new NotFoundException('Корзина не найдена');
      }
      if (cart.items.length === 0) {
        throw new BadRequestException('Корзина пуста');
      }

      const total = cart.items.reduce(
        (sum, i) => sum + i.quantity * i.product.price,
        0,
      );
      const order = await tx.order.create({
        data: {
          userId,
          total,
          items: {
            create: cart.items.map((i) => ({
              productId: i.productId,
              title: i.product.title,
              price: i.product.price,
              quantity: i.quantity,
            })),
          },
        },
        include: { items: true },
      });
      await tx.cart.delete({ where: { id: cart.id } });
      return order;
    });
  }

  findAllByUser(userId: string): Promise<OrderWithItems[]> {
    return this.prisma.order.findMany({
      where: { userId },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOneByUser(userId: string, id: string): Promise<OrderWithItems> {
    const order = await this.prisma.order.findFirst({
      where: { id, userId },
      include: { items: true },
    });
    if (!order) {
      throw new NotFoundException('Заказ не найден');
    }
    return order;
  }
}
