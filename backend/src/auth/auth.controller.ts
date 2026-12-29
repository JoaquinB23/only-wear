import { Body, Controller, Get, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Limite } from '../common/limite';
import { AuthService } from './auth.service';
import { RecuperarDto, RestablecerDto, VerificarDto } from './dto/cuenta.dto';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import type { AuthenticatedRequest } from './interfaces/authenticated-request.interface';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @Limite(10, 10)
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @Limite(10, 5)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('verificar')
  @Limite(20, 10)
  @HttpCode(200)
  verificar(@Body() dto: VerificarDto) {
    return this.authService.verificar(dto.token);
  }

  @Post('verificar/reenviar')
  @HttpCode(200)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  reenviarVerificacion(@Req() req: AuthenticatedRequest) {
    return this.authService.reenviarVerificacion(req.user.userId);
  }

  @Post('recuperar')
  @Limite(5, 10)
  @HttpCode(200)
  recuperar(@Body() dto: RecuperarDto) {
    return this.authService.recuperar(dto.email);
  }

  @Post('restablecer')
  @Limite(10, 10)
  @HttpCode(200)
  restablecer(@Body() dto: RestablecerDto) {
    return this.authService.restablecer(dto);
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  me(@Req() req: AuthenticatedRequest) {
    return this.authService.me(req.user.userId);
  }
}
