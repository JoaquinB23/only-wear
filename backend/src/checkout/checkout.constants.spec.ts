import { ZONA_COBERTURA, normalizar } from './checkout.constants';

describe('normalizar localidad (RN-02/RN-03)', () => {
  it('ignores surrounding spaces, case and accents', () => {
    expect(normalizar('  RESISTÊNCIA  ')).toBe('resistencia');
    expect(normalizar(' resistencia ')).toBe('resistencia');
    expect(normalizar('RESISTENCIA')).toBe('resistencia');
    expect(normalizar('Resistencia')).toBe('resistencia');
  });

  it('collapses internal whitespace', () => {
    expect(normalizar('  Resistencia   ')).toBe('resistencia');
    expect(normalizar('resistencia\t')).toBe('resistencia');
    expect(normalizar(' resistência\n')).toBe('resistencia');
  });

  it('keeps the coverage zone in its normalized form', () => {
    expect(ZONA_COBERTURA).toEqual(['resistencia']);
  });
});
