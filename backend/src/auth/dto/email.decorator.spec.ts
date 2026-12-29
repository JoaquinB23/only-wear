import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { LoginDto } from './login.dto';

describe('Email', () => {
  it('normaliza mayúsculas y espacios', () => {
    const dto = plainToInstance(LoginDto, { email: ' Ana@Example.COM ', password: 'x' });
    expect(validateSync(dto)).toHaveLength(0);
    expect(dto.email).toBe('ana@example.com');
  });

  it('rechaza valores que no son un correo', () => {
    for (const email of ['ana', 5, undefined]) {
      expect(validateSync(plainToInstance(LoginDto, { email, password: 'x' }))).toHaveLength(1);
    }
  });
});
