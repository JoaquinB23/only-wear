import { BadRequestException, Injectable, Logger, NotFoundException, StreamableFile } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const MIME_EXTENSION: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

const IMAGE_SIGNATURES: Record<string, (buffer: Buffer) => boolean> = {
  'image/png': (buffer) =>
    buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    ),
  'image/jpeg': (buffer) =>
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff,
  'image/webp': (buffer) =>
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP',
};

export interface ArchivoSubido {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
}

export interface UploadResult {
  url: string;
  provider: 'cloudinary' | 'local';
}

@Injectable()
export class UploadsService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly logger = new Logger(UploadsService.name);

  async subirImagen(file?: ArchivoSubido): Promise<UploadResult> {
    if (!file) {
      throw new BadRequestException('Falta el archivo de imagen.');
    }

    if (!MIME_EXTENSION[file.mimetype]) {
      throw new BadRequestException('La imagen debe ser PNG, JPG o WebP.');
    }

    if (!IMAGE_SIGNATURES[file.mimetype](file.buffer)) {
      throw new BadRequestException(
        'El contenido del archivo no coincide con el formato de imagen declarado.',
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      throw new BadRequestException('La imagen debe pesar menos de 5 MB.');
    }

    if (process.env.CLOUDINARY_URL) {
      try {
        return await this.subirACloudinary(file);
      } catch (error) {
        this.logger.warn(
          `Cloudinary no pudo subir la imagen, se usa PostgreSQL: ${(error as Error).message}`,
        );
      }
    }

    return this.guardarEnBase(file);
  }

  private async subirACloudinary(file: ArchivoSubido): Promise<UploadResult> {
    const { apiKey, apiSecret, cloudName } = this.parseCloudinaryUrl();
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = createHash('sha1')
      .update(`timestamp=${timestamp}${apiSecret}`)
      .digest('hex');

    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }),
      file.originalname || 'disenio',
    );
    form.append('api_key', apiKey);
    form.append('timestamp', timestamp);
    form.append('signature', signature);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
      { method: 'POST', body: form },
    );

    if (!response.ok) {
      throw new Error(`Cloudinary respondió ${response.status}`);
    }

    const data = (await response.json()) as { secure_url?: string };
    if (!data.secure_url) {
      throw new Error('Cloudinary no devolvió secure_url');
    }

    return { url: data.secure_url, provider: 'cloudinary' };
  }

  private async guardarEnBase(file: ArchivoSubido): Promise<UploadResult> {
    const extension = MIME_EXTENSION[file.mimetype];
    const filename = `${randomUUID()}.${extension}`;
    await this.prisma.archivoEstampa.create({
      data: { nombre: filename, mime: file.mimetype, contenido: new Uint8Array(file.buffer) },
      select: { nombre: true },
    });

    const baseUrl = (
      process.env.API_PUBLIC_URL ?? `http://localhost:${process.env.PORT ?? 3001}`
    ).replace(/\/+$/, '');

    return { url: `${baseUrl}/uploads/${filename}`, provider: 'local' };
  }

  async obtenerArchivo(nombre: string): Promise<StreamableFile> {
    const archivo = await this.prisma.archivoEstampa.findUnique({ where: { nombre } });
    if (!archivo) throw new NotFoundException('La estampa ya no está disponible.');
    return new StreamableFile(Buffer.from(archivo.contenido), { type: archivo.mime });
  }

  private parseCloudinaryUrl(): {
    apiKey: string;
    apiSecret: string;
    cloudName: string;
  } {
    const url = new URL(process.env.CLOUDINARY_URL ?? '');
    const apiKey = decodeURIComponent(url.username);
    const apiSecret = decodeURIComponent(url.password);
    const cloudName = url.hostname;

    if (!apiKey || !apiSecret || !cloudName) {
      throw new Error('CLOUDINARY_URL inválida');
    }

    return { apiKey, apiSecret, cloudName };
  }
}
