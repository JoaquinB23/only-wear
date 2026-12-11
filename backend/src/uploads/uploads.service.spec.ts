import { BadRequestException } from '@nestjs/common';
import { jest } from '@jest/globals';
import type { PrismaService } from '../prisma/prisma.service';

const create = jest.fn<() => Promise<unknown>>();
const findUnique = jest.fn<() => Promise<unknown>>();

const { MAX_UPLOAD_BYTES, UploadsService } = await import('./uploads.service');

function archivo(overrides: Record<string, unknown> = {}) {
  const buffer =
    (overrides.buffer as Buffer | undefined) ??
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return {
    buffer,
    mimetype: 'image/png',
    originalname: 'disenio.png',
    size: buffer.length,
    ...overrides,
  };
}

describe('UploadsService', () => {
  const service = new UploadsService({ archivoEstampa: { create, findUnique } } as unknown as PrismaService);
  const fetchOriginal = globalThis.fetch;
  const envOriginal = {
    cloudinary: process.env.CLOUDINARY_URL,
    apiPublic: process.env.API_PUBLIC_URL,
  };

  beforeEach(() => {
    jest.resetAllMocks();
    delete process.env.CLOUDINARY_URL;
    process.env.API_PUBLIC_URL = 'http://localhost:3001';
  });

  afterAll(() => {
    globalThis.fetch = fetchOriginal;

    if (envOriginal.cloudinary === undefined)
      delete process.env.CLOUDINARY_URL;
    else process.env.CLOUDINARY_URL = envOriginal.cloudinary;

    if (envOriginal.apiPublic === undefined) delete process.env.API_PUBLIC_URL;
    else process.env.API_PUBLIC_URL = envOriginal.apiPublic;
  });

  it('rejects a missing file', async () => {
    await expect(service.subirImagen()).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects unsupported image types', async () => {
    await expect(
      service.subirImagen(archivo({ mimetype: 'image/gif' })),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects an image whose file signature does not match its MIME type', async () => {
    await expect(
      service.subirImagen(
        archivo({
          buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
        }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(create).not.toHaveBeenCalled();
  });

  it.each([
    ['image/png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
    ['image/jpeg', Buffer.from([0xff, 0xd8, 0xff, 0xd9])],
    ['image/webp', Buffer.from('RIFF\x04\x00\x00\x00WEBP')],
  ])('accepts a valid %s file signature', async (mimetype, buffer) => {
    await expect(
      service.subirImagen(archivo({ mimetype, buffer })),
    ).resolves.toMatchObject({ provider: 'local' });
  });

  it('rejects images larger than 5 MB', async () => {
    await expect(
      service.subirImagen(archivo({ size: MAX_UPLOAD_BYTES + 1 })),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(create).not.toHaveBeenCalled();
  });

  it('uses Cloudinary when CLOUDINARY_URL is configured', async () => {
    process.env.CLOUDINARY_URL = 'cloudinary://api-key:api-secret@demo';
    const fetchMock = jest.fn(async () => ({
      ok: true,
      json: async () => ({
        secure_url: 'https://res.cloudinary.com/demo/image/upload/a.png',
      }),
    }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await service.subirImagen(archivo());

    expect(result).toEqual({
      url: 'https://res.cloudinary.com/demo/image/upload/a.png',
      provider: 'cloudinary',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.cloudinary.com/v1_1/demo/image/upload',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('falls back to local storage when Cloudinary fails', async () => {
    process.env.CLOUDINARY_URL = 'cloudinary://api-key:api-secret@demo';
    globalThis.fetch = jest.fn(async () => ({
      ok: false,
      status: 500,
      json: async () => ({}),
    })) as unknown as typeof fetch;

    const result = await service.subirImagen(archivo());

    expect(result.provider).toBe('local');
    expect(result.url).toMatch(
      /^http:\/\/localhost:3001\/uploads\/[0-9a-f-]+\.png$/,
    );
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('preserves the uploaded bytes and reads them back under the returned filename', async () => {
    const result = await service.subirImagen(archivo());

    expect(result.provider).toBe('local');
    const nombre = new URL(result.url).pathname.split('/').pop()!;
    const data = { nombre, mime: 'image/png', contenido: new Uint8Array(archivo().buffer) };
    expect(create).toHaveBeenCalledWith({ data, select: { nombre: true } });
    findUnique.mockResolvedValue(data);
    const file = await service.obtenerArchivo(nombre);
    expect(findUnique).toHaveBeenCalledWith({ where: { nombre } });
    expect(file.getHeaders().type).toBe('image/png');
    const chunks = [];
    for await (const chunk of file.getStream()) chunks.push(Buffer.from(chunk));
    expect(Buffer.concat(chunks)).toEqual(archivo().buffer);
  });
});
