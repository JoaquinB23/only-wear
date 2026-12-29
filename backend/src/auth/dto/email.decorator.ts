import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsEmail } from 'class-validator';

/** Email válido, siempre en minúsculas: Ana@x.com y ana@x.com son la misma cuenta. */
export function Email() {
  return applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? value.trim().toLowerCase() : value,
    ),
    IsEmail({}, { message: 'Ingresá un correo válido' }),
  );
}
