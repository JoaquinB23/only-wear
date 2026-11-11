import { describe, expect, it } from "vitest";
import {
  DESIGN_SCALE_STEP,
  MAX_DESIGN_SCALE,
  MIN_DESIGN_SCALE,
  clampDesignScale,
} from "@/lib/personalizer-scale";

describe("escala del personalizador", () => {
  it("mantiene el mínimo de 50 % y el máximo de 150 %", () => {
    expect(MIN_DESIGN_SCALE).toBe(0.5);
    expect(MAX_DESIGN_SCALE).toBe(1.5);
    expect(clampDesignScale(0.5)).toBe(0.5);
    expect(clampDesignScale(1.5)).toBe(1.5);
  });

  it("recorta valores fuera del rango", () => {
    expect(clampDesignScale(0.2)).toBe(0.5);
    expect(clampDesignScale(0)).toBe(0.5);
    expect(clampDesignScale(-3)).toBe(0.5);
    expect(clampDesignScale(1.9)).toBe(1.5);
    expect(clampDesignScale(99)).toBe(1.5);
  });

  it("redondea al paso de 10 % para no acumular decimales", () => {
    expect(DESIGN_SCALE_STEP).toBe(0.1);
    expect(clampDesignScale(1.0000001)).toBe(1);
    expect(clampDesignScale(0.7000001)).toBe(0.7);
  });

  it("usa 100 % ante valores no numéricos", () => {
    expect(clampDesignScale(Number.NaN)).toBe(1);
    expect(clampDesignScale(Number.POSITIVE_INFINITY)).toBe(1);
  });
});
