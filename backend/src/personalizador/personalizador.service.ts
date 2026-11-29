import { Injectable } from '@nestjs/common';
import { Talle } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PersonalizadorService {
  constructor(private readonly prisma: PrismaService) {}

  async findPrecios() {
    const tarifa = await this.prisma.precioRemeraLisa.findUnique({ where: { id: 1 } });
    return tarifa ? Object.values(Talle).map(talle => ({ talle, precio: tarifa.precio, updatedAt: tarifa.updatedAt })) : [];
  }

  updatePrecio(precio: number) {
    return this.prisma.precioRemeraLisa.upsert({
      where: { id: 1 },
      update: { precio },
      create: { id: 1, precio },
    });
  }
}
