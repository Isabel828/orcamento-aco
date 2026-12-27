// Testes do catálogo e do cálculo de peso:  node --test testes/aco.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";

import { MASSA_NOMINAL_NBR7480, calcularPesoLivre, formulas, montarCatalogo, pesoChapaM2, pesoItem, validarMedidas } from "../src/aco.js";

const perto = (a, b, tolerancia) => assert.ok(Math.abs(a - b) <= tolerancia, `${a} deveria estar perto de ${b}`);

test("vergalhão: fórmula confere com a massa nominal da NBR 7480 (diferença menor que 0,5%)", () => {
  for (const [d, nominal] of Object.entries(MASSA_NOMINAL_NBR7480)) {
    const calculado = formulas.redonda({ d: Number(d) });
    assert.ok(Math.abs(calculado - nominal) / nominal < 0.005, `${d} mm: ${calculado} x ${nominal}`);
  }
});

test("fórmulas de cada formato", () => {
  perto(formulas.quadrada({ a: 20 }), 3.14, 0.001);                       // 20 x 20 mm
  perto(formulas.chata({ largura: 50.8, espessura: 6.35 }), 2.532, 0.001);   // 2" x 1/4"
  perto(formulas.cantoneira({ aba: 50.8, espessura: 6.35 }), 4.748, 0.001);  // 2" x 1/4": tabela comercial 4,74 kg/m
  perto(formulas.tuboRedondo({ d: 50.8, espessura: 2.25 }), 2.694, 0.001);
  perto(formulas.tuboRetangular({ a: 50, b: 50, espessura: 2 }), 3.014, 0.001); // tabela com cantos: 2,93 a 3,01 kg/m
  assert.equal(pesoChapaM2(6.3), 49.455);                                      // 6,3 mm x 7,85
});

test("peso da linha: barra e chapa", () => {
  const catalogo = montarCatalogo();
  const v10 = catalogo.find((p) => p.descricao === "Vergalhão CA-50 10 mm");
  assert.equal(pesoItem(v10, { quantidade: 50, comprimento: 12 }), 370.2);    // 0,617 kg/m (tabela) x 12 x 50
  assert.equal(pesoItem(v10, { quantidade: 10, comprimento: 3 }), 18.51);
  const chapa = catalogo.find((p) => p.descricao === "Chapa 3 mm");
  assert.equal(pesoItem(chapa, { quantidade: 2 }), 169.56);                     // 23,55 kg/m² x 1,2 x 3 x 2
  assert.equal(pesoItem(chapa, { quantidade: 1, largura: 1, comprimento: 2 }), 47.1);
  const w = catalogo.find((p) => p.familia === "PERFIL_W" && p.kgm === 21);
  assert.equal(pesoItem(w, { quantidade: 3, comprimento: 12 }), 756);
});

test("catálogo sem ids repetidos e com peso em todos os produtos", () => {
  const c = montarCatalogo();
  assert.equal(new Set(c.map((p) => p.id)).size, c.length);
  assert.ok(c.every((p) => (p.familia === "CHAPA" ? p.kgm2 > 0 : p.kgm > 0 && p.comprimento > 0)));
});

test("calculadora livre e validação de medidas", () => {
  assert.equal(calcularPesoLivre("redonda", { d: 12.5 }, 12, 10), 115.6);
  assert.equal(calcularPesoLivre("chapa", { espessura: 4.75, largura: 1.2, comprimento: 3 }, 0, 1), 134.23);
  assert.throws(() => calcularPesoLivre("hexagonal", {}, 1));
  assert.equal(validarMedidas("redonda", { d: 10 }), "");
  assert.ok(validarMedidas("redonda", { d: 0 }).includes("maiores que zero"));
  assert.ok(validarMedidas("tuboRedondo", { d: 20, espessura: 10 }).includes("raio"));
  assert.ok(validarMedidas("cantoneira", { aba: 5, espessura: 6 }).includes("aba"));
  assert.ok(validarMedidas("tuboRetangular", { a: 20, b: 30, espessura: 10 }).includes("grande"));
});
