import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Rol } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-request.interface';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDisenioDto } from './dto/create-disenio.dto';

@Injectable()
export class DiseniosService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Crea el diseño con el precio vigente del talle. El cliente nunca manda
   * el precio: se lee de PrecioPersonalizado (fuente de verdad del servidor).
   */
  async create(usuarioId: string, dto: CreateDisenioDto) {
    const imagenUrl = this.validarImagenUrl(dto.imagenUrl);

    const precio = await this.prisma.precioPersonalizado.findUnique({
      where: { talle: dto.talle },
    });
    if (!precio) {
      throw new BadRequestException(
        `No hay precio configurado para el talle ${dto.talle}.`,
      );
    }

    return this.prisma.disenioPersonalizado.create({
      data: {
        usuarioId,
        imagenUrl,
        posicionX: dto.posicionX,
        posicionY: dto.posicionY,
        escala: dto.escala,
        talle: dto.talle,
        precio: precio.precio,
      },
    });
  }

  /** El dueño puede ver su diseño; un administrador puede ver cualquiera. */
  async findOneForUser(id: string, requester: AuthenticatedUser) {
    const disenio = await this.prisma.disenioPersonalizado.findUnique({
      where: { id },
    });

    if (!disenio) {
      throw new NotFoundException(`No se encontró el diseño ${id}.`);
    }

    if (
      disenio.usuarioId !== requester.userId &&
      requester.rol !== Rol.ADMINISTRADOR
    ) {
      throw new ForbiddenException('No tenés acceso a este diseño.');
    }

    return disenio;
  }

  private validarImagenUrl(imagenUrl: string): string {
    const value = imagenUrl.trim();
    const esRemota = /^https?:\/\//i.test(value);
    const esLocal = value.startsWith('/uploads/');

    if (!esRemota && !esLocal) {
      throw new BadRequestException(
        'La imagen debe ser una URL http(s) o una ruta /uploads/...',
      );
    }

    return value;
  }
}
