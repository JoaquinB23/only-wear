import { Injectable } from '@nestjs/common';
import { Talle } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PersonalizadorService {
  constructor(private readonly prisma: PrismaService) {}

  /** Precios públicos que usa el personalizador para mostrar el valor por talle. */
  findPrecios() {
    return this.prisma.precioPersonalizado.findMany({
      orderBy: { talle: 'asc' },
    });
  }

  /** El administrador fija el precio vigente de cada talle. */
  updatePrecio(talle: Talle, precio: number) {
    return this.prisma.precioPersonalizado.upsert({
      where: { talle },
      update: { precio },
      create: { talle, precio },
    });
  }
}
