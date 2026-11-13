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
    const esLocal =
      /^\/uploads\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:png|jpg|webp)$/i.test(
        value,
      );
    const cloudinaryConfig = process.env.CLOUDINARY_URL;
    const cloudinaryConfigUrl =
      cloudinaryConfig && URL.canParse(cloudinaryConfig)
        ? new URL(cloudinaryConfig)
        : null;
    const cloudName =
      cloudinaryConfigUrl?.protocol === 'cloudinary:'
        ? cloudinaryConfigUrl.hostname
        : '';
    const cloudinaryUrl = URL.canParse(value) ? new URL(value) : null;
    const esCloudinary =
      cloudName !== '' &&
      cloudinaryUrl?.protocol === 'https:' &&
      cloudinaryUrl.host === 'res.cloudinary.com' &&
      cloudinaryUrl.username === '' &&
      cloudinaryUrl.password === '' &&
      cloudinaryUrl.search === '' &&
      cloudinaryUrl.hash === '' &&
      cloudinaryUrl.pathname.startsWith(
        `/${cloudName}/image/upload/`,
      );

    if (!esLocal && !esCloudinary) {
      throw new BadRequestException(
        'La imagen debe ser una ruta /uploads/<uuid>.<ext> o una URL del Cloudinary configurado.',
      );
    }

    return value;
  }
}
