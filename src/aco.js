// Catálogo de produtos de aço e cálculo do peso teórico.
//
// O peso vem das medidas e da densidade do aço carbono (7.850 kg/m³). Com as medidas em
// milímetros, 1 mm² de seção em 1 metro de barra pesa 0,00785 kg. É a mesma conta que as
// distribuidoras usam nas tabelas de peso teórico; o peso real pode variar dentro da
// tolerância da norma de cada produto.

export const DENSIDADE = 7850;          // kg/m³
export const KG_POR_MM2_M = DENSIDADE / 1e6;   // 0,00785 kg por mm² de seção por metro

export const FAMILIAS = {
  VERGALHAO: { nome: "Vergalhão CA-50", venda: "barra" },
  BARRA_REDONDA: { nome: "Barra redonda", venda: "barra" },
  BARRA_QUADRADA: { nome: "Barra quadrada", venda: "barra" },
  BARRA_CHATA: { nome: "Barra chata", venda: "barra" },
  CANTONEIRA: { nome: "Cantoneira de abas iguais", venda: "barra" },
  TUBO_REDONDO: { nome: "Tubo redondo", venda: "barra" },
  TUBO_QUADRADO: { nome: "Tubo quadrado", venda: "barra" },
  TUBO_RETANGULAR: { nome: "Tubo retangular", venda: "barra" },
  PERFIL_W: { nome: "Perfil W (viga I)", venda: "barra" },
  CHAPA: { nome: "Chapa grossa e fina", venda: "chapa" },
};

const arred = (n, casas = 3) => Math.round(n * 10 ** casas) / 10 ** casas;

// Peso por metro (kg/m) de cada formato, com as medidas em milímetros.
export const formulas = {
  redonda: ({ d }) => (Math.PI / 4) * d * d * KG_POR_MM2_M,
  quadrada: ({ a }) => a * a * KG_POR_MM2_M,
  chata: ({ largura, espessura }) => largura * espessura * KG_POR_MM2_M,
  // Cantoneira: duas abas menos o quadrado da quina, contado duas vezes
  cantoneira: ({ aba, espessura }) => (2 * aba - espessura) * espessura * KG_POR_MM2_M,
  tuboRedondo: ({ d, espessura }) => Math.PI * (d - espessura) * espessura * KG_POR_MM2_M,
  // Tubos de seção quadrada e retangular sem considerar o raio dos cantos (diferença menor que 3%)
  tuboRetangular: ({ a, b, espessura }) => (2 * (a + b) - 4 * espessura) * espessura * KG_POR_MM2_M,
};

// Peso por metro quadrado (kg/m²) de chapa: 7,85 kg por milímetro de espessura.
export const pesoChapaM2 = (espessura) => espessura * DENSIDADE / 1000;

// Vergalhão: massa nominal por metro da NBR 7480, usada para conferir a fórmula.
export const MASSA_NOMINAL_NBR7480 = { 6.3: 0.245, 8: 0.395, 10: 0.617, 12.5: 0.963, 16: 1.578, 20: 2.466, 25: 3.853 };

const fmt = (n) => String(n).replace(".", ",");

function produto(id, familia, descricao, kgm, comprimento, medidas) {
  return { id, familia, descricao, kgm: arred(kgm), comprimento, medidas };
}

// Catálogo de partida. O comprimento é o da barra comercial (m); chapa usa kg/m².
export function montarCatalogo() {
  const lista = [];
  let id = 1;
  for (const d of [6.3, 8, 10, 12.5, 16, 20, 25]) lista.push(produto(id++, "VERGALHAO", `Vergalhão CA-50 ${fmt(d)} mm`, formulas.redonda({ d }), 12, { d }));
  for (const [pol, d] of [["1/2\"", 12.7], ["3/4\"", 19.05], ["1\"", 25.4]]) lista.push(produto(id++, "BARRA_REDONDA", `Barra redonda ${pol} (${fmt(d)} mm)`, formulas.redonda({ d }), 6, { d }));
  for (const [pol, a] of [["1/2\"", 12.7], ["3/4\"", 19.05]]) lista.push(produto(id++, "BARRA_QUADRADA", `Barra quadrada ${pol}`, formulas.quadrada({ a }), 6, { a }));
  for (const [nome, largura, espessura] of [["1\" x 1/8\"", 25.4, 3.18], ["1.1/2\" x 3/16\"", 38.1, 4.76], ["2\" x 1/4\"", 50.8, 6.35]])
    lista.push(produto(id++, "BARRA_CHATA", `Barra chata ${nome}`, formulas.chata({ largura, espessura }), 6, { largura, espessura }));
  for (const [nome, aba, espessura] of [["1\" x 1/8\"", 25.4, 3.18], ["1.1/2\" x 3/16\"", 38.1, 4.76], ["2\" x 1/4\"", 50.8, 6.35]])
    lista.push(produto(id++, "CANTONEIRA", `Cantoneira ${nome}`, formulas.cantoneira({ aba, espessura }), 6, { aba, espessura }));
  for (const [nome, d, espessura] of [["1\" x 1,50 mm", 25.4, 1.5], ["1.1/2\" x 2,00 mm", 38.1, 2], ["2\" x 2,25 mm", 50.8, 2.25]])
    lista.push(produto(id++, "TUBO_REDONDO", `Tubo redondo ${nome}`, formulas.tuboRedondo({ d, espessura }), 6, { d, espessura }));
  for (const [a, espessura] of [[20, 1.2], [30, 1.5], [50, 2]])
    lista.push(produto(id++, "TUBO_QUADRADO", `Tubo quadrado ${a} x ${a} x ${fmt(espessura)} mm`, formulas.tuboRetangular({ a, b: a, espessura }), 6, { a, b: a, espessura }));
  for (const [a, b, espessura] of [[50, 30, 1.5], [100, 50, 2]])
    lista.push(produto(id++, "TUBO_RETANGULAR", `Tubo retangular ${a} x ${b} x ${fmt(espessura)} mm`, formulas.tuboRetangular({ a, b, espessura }), 6, { a, b, espessura }));
  // Perfis W: o número depois do "x" já é a massa em kg/m (tabela do fabricante)
  for (const [nome, kgm] of [["W 150 x 13,0", 13], ["W 200 x 15,0", 15], ["W 250 x 17,9", 17.9], ["W 310 x 21,0", 21]])
    lista.push(produto(id++, "PERFIL_W", `Perfil ${nome}`, kgm, 12, {}));
  for (const espessura of [2, 3, 4.75, 6.3, 9.5])
    lista.push({ id: id++, familia: "CHAPA", descricao: `Chapa ${fmt(espessura)} mm`, kgm2: arred(pesoChapaM2(espessura)), largura: 1.2, comprimento: 3, medidas: { espessura } });
  return lista;
}

// Peso de uma linha do orçamento.
// Barra: kg/m × comprimento × quantidade. Chapa: kg/m² × largura × comprimento × quantidade.
export function pesoItem(produto, item) {
  const qtd = Number(item.quantidade) || 0;
  if (produto.familia === "CHAPA") {
    const largura = Number(item.largura ?? produto.largura);
    const comprimento = Number(item.comprimento ?? produto.comprimento);
    return arred(produto.kgm2 * largura * comprimento * qtd, 2);
  }
  const comprimento = Number(item.comprimento ?? produto.comprimento);
  return arred(produto.kgm * comprimento * qtd, 2);
}

// Calculadora livre: peso de um formato qualquer pelas medidas digitadas.
export function calcularPesoLivre(formato, medidas, comprimentoM, quantidade = 1) {
  if (formato === "chapa") {
    const { espessura, largura, comprimento } = medidas;
    return arred(pesoChapaM2(espessura) * largura * comprimento * quantidade, 2);
  }
  const f = formulas[formato];
  if (!f) throw new Error("Formato desconhecido.");
  return arred(f(medidas) * comprimentoM * quantidade, 2);
}

export function validarMedidas(formato, medidas) {
  const valores = Object.values(medidas);
  if (!valores.length || valores.some((v) => !(Number(v) > 0))) return "Preencha todas as medidas com números maiores que zero.";
  if ((formato === "tuboRedondo") && medidas.espessura * 2 >= medidas.d) return "A espessura não pode ser maior que o raio do tubo.";
  if (formato === "tuboRetangular" && medidas.espessura * 2 >= Math.min(medidas.a, medidas.b)) return "A espessura é grande demais para essas medidas.";
  if (formato === "cantoneira" && medidas.espessura >= medidas.aba) return "A espessura precisa ser menor que a aba.";
  return "";
}
