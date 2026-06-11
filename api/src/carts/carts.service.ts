import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';

@Injectable()
export class CartsService {
  constructor(private readonly prisma: PrismaService) {}

  async create() {
    const cart = await this.prisma.cart.create({ data: {} });
    return this.getById(cart.id);
  }

  async getById(id: string) {
    const cart = await this.prisma.cart.findUnique({
      where: { id },
      include: {
        items: {
          include: { product: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!cart) {
      throw new NotFoundException('Корзина не найдена');
    }
    const totalQuantity = cart.items.reduce((sum, i) => sum + i.quantity, 0);
    const totalPrice = cart.items.reduce(
      (sum, i) => sum + i.quantity * i.product.price,
      0,
    );
    return { ...cart, totalQuantity, totalPrice };
  }

  async addItem(cartId: string, dto: AddCartItemDto) {
    await this.ensureCart(cartId);
    const product = await this.prisma.product.findUnique({
      where: { id: dto.productId },
    });
    if (!product) {
      throw new NotFoundException('Товар не найден');
    }
    await this.prisma.cartItem.upsert({
      where: { cartId_productId: { cartId, productId: dto.productId } },
      update: { quantity: { increment: dto.quantity } },
      create: { cartId, productId: dto.productId, quantity: dto.quantity },
    });
    return this.getById(cartId);
  }

  async updateItem(cartId: string, itemId: string, dto: UpdateCartItemDto) {
    await this.ensureItem(cartId, itemId);
    await this.prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity: dto.quantity },
    });
    return this.getById(cartId);
  }

  async removeItem(cartId: string, itemId: string) {
    await this.ensureItem(cartId, itemId);
    await this.prisma.cartItem.delete({ where: { id: itemId } });
    return this.getById(cartId);
  }

  private async ensureCart(cartId: string): Promise<void> {
    const cart = await this.prisma.cart.findUnique({ where: { id: cartId } });
    if (!cart) {
      throw new NotFoundException('Корзина не найдена');
    }
  }

  private async ensureItem(cartId: string, itemId: string): Promise<void> {
    const item = await this.prisma.cartItem.findFirst({
      where: { id: itemId, cartId },
    });
    if (!item) {
      throw new NotFoundException('Позиция корзины не найдена');
    }
  }
}
