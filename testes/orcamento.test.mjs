// Testes das regras do orçamento:  node --test testes/orcamento.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";

import { montarCatalogo } from "../src/aco.js";
import {
  PRECOS_PADRAO, REGRAS, acompanhamento, calcularFrete, cnpjValido, cortesSugeridos, cpfValido, indicadores, mensagemProposta, montarItem,
  motivosDePerda, prazoEntrega, reajustar, resumoCliente, situacaoDesconto, totalizar, validarCliente, validarItem, vencido,
} from "../src/orcamento.js";
import { criarDemonstracao } from "../src/demonstracao.js";

const HOJE = "2026-12-27";
const catalogo = montarCatalogo();
const p = (descricao) => catalogo.find((x) => x.descricao === descricao);

// Gera os dígitos verificadores, para testar sem usar documentos reais
function completarCnpj(base12) {
  const dv = (b) => { const pesos = b.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; const r = [...b].reduce((t, n, i) => t + Number(n) * pesos[i], 0) % 11; return r < 2 ? 0 : 11 - r; };
  const d1 = dv(base12); return base12 + d1 + dv(base12 + d1);
}
function completarCpf(base9) {
  const dv = (b) => { const r = ([...b].reduce((t, n, i) => t + Number(n) * (b.length + 1 - i), 0) * 10) % 11; return r === 10 ? 0 : r; };
  const d1 = dv(base9); return base9 + d1 + dv(base9 + d1);
}

test("CPF e CNPJ pelos dígitos verificadores", () => {
  const cnpj = completarCnpj("123456780001");
  assert.ok(cnpjValido(cnpj));
  assert.ok(!cnpjValido(cnpj.slice(0, 13) + ((Number(cnpj[13]) + 1) % 10)));
  assert.ok(!cnpjValido("11111111111111"));
  const cpf = completarCpf("123456789");
  assert.ok(cpfValido(cpf));
  assert.ok(!cpfValido("12345678900"));
  assert.ok(!cpfValido("00000000000"));
});

test("cadastro de cliente", () => {
  const ok = { nome: "Serralheria Teste", documento: "", telefone: "98991234567", cidade: "São Luís" };
  assert.deepEqual(validarCliente(ok, []), []);
  assert.equal(validarCliente({ ...ok, documento: "123", telefone: "1234", cidade: "Recife" }, []).length, 3);
  const doc = completarCnpj("223344550001");
  assert.ok(validarCliente({ ...ok, documento: doc }, [{ id: 9, documento: doc }]).join().includes("Já existe"));
});

test("item guarda o preço do dia e valida medidas", () => {
  const v = p("Vergalhão CA-50 10 mm");
  const item = montarItem(v, { quantidade: 10, comprimento: 12 }, PRECOS_PADRAO);
  assert.equal(item.precoKg, 7.2);
  assert.deepEqual(validarItem(v, item), []);
  assert.ok(validarItem(v, { ...item, comprimento: 13 })[0].includes("12 m"));
  assert.ok(validarItem(v, { ...item, quantidade: 2.5 })[0].includes("inteiro"));
  assert.equal(cortesSugeridos(v, { ...item, comprimento: 3 }), 10);
  assert.equal(cortesSugeridos(v, item), 0);
});

test("frete: grátis em São Luís acima de 1 t, mínimo, viagens e retirada", () => {
  assert.equal(calcularFrete(1500, "São Luís").valor, 0);
  assert.equal(calcularFrete(300, "São Luís").valor, REGRAS.freteMinimo);
  const bacabal = calcularFrete(5000, "Bacabal");
  assert.equal(bacabal.valor, 60 + 240 * 2 * 3.2);
  assert.equal(calcularFrete(30000, "Rosário").viagens, 3);
  assert.equal(calcularFrete(30000, "Rosário").valor, 3 * (60 + 70 * 2 * 3.2));
  assert.equal(calcularFrete(5000, "Imperatriz", true).valor, 0);
  assert.equal(prazoEntrega("Imperatriz", false), "4 a 6 dias úteis");
  assert.equal(prazoEntrega("Raposa", false), "1 dia útil");
});

test("alçada de desconto", () => {
  assert.equal(situacaoDesconto(5).precisaAprovacao, false);
  assert.equal(situacaoDesconto(7).precisaAprovacao, true);
  assert.equal(situacaoDesconto(12).ok, false);
  assert.equal(situacaoDesconto(-1).ok, false);
});

test("totais: desconto só no material, corte e frete somados", () => {
  const v = p("Vergalhão CA-50 10 mm");
  const chapa = p("Chapa 3 mm");
  const o = {
    data: HOJE, cidade: "Rosário", retirada: false, desconto: 5,
    itens: [montarItem(v, { quantidade: 100, comprimento: 12 }, PRECOS_PADRAO), { ...montarItem(chapa, { quantidade: 2 }, PRECOS_PADRAO), cortes: 4 }],
  };
  const t = totalizar(o, catalogo);
  assert.equal(t.peso, 740.4 + 169.56);
  assert.equal(t.material, Math.round((740.4 * 7.2 + 169.56 * 8.4) * 100) / 100);
  assert.equal(t.cortes, 4 * REGRAS.precoCorte);
  assert.equal(t.desconto, Math.round(t.material * 0.05 * 100) / 100);
  assert.equal(t.frete.valor, 60 + 70 * 2 * 3.2);
  assert.equal(t.total, Math.round((t.material + t.cortes - t.desconto + t.frete.valor) * 100) / 100);
});

test("reajuste muda a tabela, guarda histórico e não altera orçamentos já feitos", () => {
  const precos = { ...PRECOS_PADRAO };
  const historico = [];
  const v = p("Vergalhão CA-50 10 mm");
  const antigo = { data: HOJE, cidade: "São Luís", desconto: 0, itens: [montarItem(v, { quantidade: 10 }, precos)] };
  const antes = totalizar(antigo, catalogo).total;
  reajustar(precos, ["VERGALHAO"], 5, HOJE, "Gerente", historico);
  assert.equal(precos.VERGALHAO, 7.56);
  assert.equal(precos.CHAPA, PRECOS_PADRAO.CHAPA);
  assert.deepEqual(historico[0], { data: HOJE, familia: "VERGALHAO", de: 7.2, para: 7.56, percentual: 5, usuario: "Gerente" });
  assert.equal(totalizar(antigo, catalogo).total, antes);
  assert.throws(() => reajustar(precos, [], 5, HOJE, "G", historico));
  assert.throws(() => reajustar(precos, ["CHAPA"], 40, HOJE, "G", historico));
});

test("validade e acompanhamento dos enviados", () => {
  const base = { status: "ENVIADO", itens: [] };
  assert.equal(vencido({ ...base, data: "2026-12-20" }, HOJE), true);
  assert.equal(vencido({ ...base, data: "2026-12-24" }, HOJE), false);
  const lista = [
    { ...base, id: 1, data: "2026-12-26", enviadoEm: "2026-12-26" },                   // enviado ontem: ainda não
    { ...base, id: 2, data: "2026-12-24", enviadoEm: "2026-12-24" },                   // 3 dias sem resposta
    { ...base, id: 3, data: "2026-12-23", enviadoEm: "2026-12-23", contatos: [{ data: "2026-12-26", nota: "x" }] }, // vence amanhã
    { ...base, id: 4, data: "2026-12-20", status: "APROVADO" },
  ];
  assert.deepEqual(acompanhamento(lista, HOJE).map((x) => x.orcamento.id), [3, 2]);
});

test("mensagem da proposta sem listas com hífen", () => {
  const v = p("Vergalhão CA-50 12,5 mm");
  const o = { numero: "2026-0001", data: HOJE, cidade: "São Luís", retirada: false, desconto: 0, itens: [montarItem(v, { quantidade: 20 }, PRECOS_PADRAO)] };
  const m = mensagemProposta("Aço Modelo", { nome: "Construtora X", contato: "Rogério Lima" }, o, totalizar(o, catalogo), { nome: "Carlos Lima" });
  assert.ok(m.startsWith("Olá, Rogério!"));
  assert.ok(m.includes("*Total: R$"));
  assert.ok(m.includes("Válido até 01/01/2027"));
  assert.ok(m.split("\n").every((l) => !/^\s*[-*•]\s/.test(l)));
});

test("demonstração coerente com as regras", () => {
  const d = criarDemonstracao(HOJE);
  assert.ok(d.orcamentos.length > 120);
  for (const o of d.orcamentos) {
    assert.ok(o.data <= HOJE);
    assert.ok(o.itens.length > 0);
    assert.ok(o.desconto <= REGRAS.descontoMaximo);
    if (o.desconto > REGRAS.descontoVendedor && o.status !== "AGUARDANDO_APROVACAO") assert.ok(o.aprovadoPor, `${o.numero} sem aprovação`);
    if (o.status === "PERDIDO") assert.ok(o.motivoPerda);
    if (o.status === "APROVADO") assert.ok(o.fechadoEm >= o.data && o.fechadoEm <= HOJE);
    for (const i of o.itens) assert.deepEqual(validarItem(d.catalogo.find((x) => x.id === i.produtoId), i), []);
  }
  const ind = indicadores(d, "2026-07-01", HOJE);
  assert.ok(ind.conversao > 0 && ind.conversao < 100 && ind.kg > 0);
  assert.equal(motivosDePerda(d.orcamentos, "2026-07-01", HOJE).reduce((t, m) => t + m.quantidade, 0), d.orcamentos.filter((o) => o.status === "PERDIDO" && o.data >= "2026-07-01").length);
  // Itens anteriores ao reajuste usam a tabela antiga
  const reajuste = d.historicoPrecos[0].data;
  const antes = d.orcamentos.find((o) => o.data < reajuste && o.itens.some((i) => d.catalogo.find((x) => x.id === i.produtoId).familia === "VERGALHAO"));
  assert.ok(antes.itens.filter((i) => d.catalogo.find((x) => x.id === i.produtoId).familia === "VERGALHAO").every((i) => i.precoKg < PRECOS_PADRAO.VERGALHAO));
  const r = resumoCliente(d, 1);
  assert.ok(r.orcamentos >= r.fechados);
});
