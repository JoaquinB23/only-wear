import { jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { Rol } from '@prisma/client';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  const authService = {
    register: jest.fn(),
    login: jest.fn(),
    me: jest.fn(),
  };
  let controller: AuthController;

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authService }],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('pasa el userId del JWT a /auth/me', async () => {
    authService.me.mockResolvedValue({ id: 'user-id', rol: 'CLIENTE' });

    await controller.me({
      user: { userId: 'user-id', email: 'cliente@onlywear.local', rol: Rol.CLIENTE },
    });

    expect(authService.me).toHaveBeenCalledWith('user-id');
  });
});
