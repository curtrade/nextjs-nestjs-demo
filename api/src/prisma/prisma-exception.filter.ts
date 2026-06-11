import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Prisma } from '@prisma/client';

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter extends BaseExceptionFilter {
  catch(
    exception: Prisma.PrismaClientKnownRequestError,
    host: ArgumentsHost,
  ): void {
    super.catch(this.mapError(exception), host);
  }

  private mapError(e: Prisma.PrismaClientKnownRequestError): Error {
    switch (e.code) {
      case 'P2002':
        return new ConflictException('Запись с такими данными уже существует');
      case 'P2025':
        return new NotFoundException('Запись не найдена');
      case 'P2003':
        return new BadRequestException('Нарушение ссылочной целостности');
      default:
        return e;
    }
  }
}
