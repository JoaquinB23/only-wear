import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateDisenioDto } from './create-disenio.dto';

function build(escala: number): CreateDisenioDto {
  return plainToInstance(CreateDisenioDto, {
    imagenUrl: 'https://example.com/estampa.png',
    posicionX: 50,
    posicionY: 40,
    escala,
    talle: 'M',
  });
}

async function escalaErrors(escala: number) {
  const errors = await validate(build(escala));
  return errors
    .filter((error) => error.property === 'escala')
    .flatMap((error) => Object.keys(error.constraints ?? {}));
}

describe('CreateDisenioDto · escala', () => {
  it('acepta el arrastre al 150 % con coordenadas redondeadas y explica las inválidas', async () => {
    const dto = build(1.5);
    dto.posicionX = 50 + (13 / 481) * 100;
    dto.posicionY = 44 + (9 / 523) * 100;
    const errores = await validate(dto);
    expect(errores.map(error => error.property).sort()).toEqual(['posicionX', 'posicionY']);
    for (const error of errores) {
      expect(error.constraints?.isNumber).toContain('Centrar diseño');
    }
    dto.posicionX = Number(dto.posicionX.toFixed(2));
    dto.posicionY = Number(dto.posicionY.toFixed(2));
    expect(await validate(dto)).toEqual([]);
  });

  it('acepta el mínimo de 50 % (0.5)', async () => {
    await expect(escalaErrors(0.5)).resolves.toEqual([]);
  });

  it('acepta el máximo de 150 % (1.5)', async () => {
    await expect(escalaErrors(1.5)).resolves.toEqual([]);
  });

  it('acepta valores intermedios', async () => {
    await expect(escalaErrors(0.9)).resolves.toEqual([]);
    await expect(escalaErrors(1)).resolves.toEqual([]);
  });

  it('rechaza menos de 50 % y más de 150 %', async () => {
    const below = await escalaErrors(0.49);
    const above = await escalaErrors(1.51);

    expect(below).toContain('min');
    expect(above).toContain('max');
  });
});
