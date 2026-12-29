import {
  Controller,
  Get,
  Param,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Limite } from '../common/limite';
import {
  MAX_UPLOAD_BYTES,
  UploadsService,
  type ArchivoSubido,
} from './uploads.service';

@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Get(':nombre')
  obtener(@Param('nombre') nombre: string) {
    return this.uploadsService.obtenerArchivo(nombre);
  }

  @Post()
  @Limite(30, 10)
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES } }),
  )
  subir(@UploadedFile() file: ArchivoSubido) {
    return this.uploadsService.subirImagen(file);
  }
}
