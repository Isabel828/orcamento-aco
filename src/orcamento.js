// Regras do orçamento: preço por quilo, cortes, frete, alçada de desconto, situação,
// acompanhamento e indicadores.

import { FAMILIAS, pesoItem } from "./aco.js";

export const PERFIS = {
  VENDEDOR: { nome: "Vendedor", areas: ["orcamentos", "novo", "acompanhamento", "clientes", "calculadora"] },
  GERENTE: { nome: "Gerente", areas: ["painel", "orcamentos", "novo", "acompanhamento", "aprovacoes", "clientes", "precos", "calculadora"] },
};

export const STATUS = {
  RASCUNHO: "Rascunho",
  AGUARDANDO_APROVACAO: "Aguardando aprovação",
  ENVIADO: "Enviado ao cliente",
  APROVADO: "Fechado",
  PERDIDO: "Perdido",
};

export const MOTIVOS_PERDA = ["Preço", "Prazo de entrega", "Frete", "Comprou com concorrente", "Obra adiada", "Sem resposta"];

export const REGRAS = {
  descontoVendedor: 5,      // % que o vendedor dá sozinho
  descontoMaximo: 10,       // % máximo, com aprovação do gerente
  validadeDias: 5,          // o preço do aço muda com frequência
  diasParaRetorno: 2,       // depois de enviado, ligar de novo se o cliente não respondeu
  precoCorte: 4.5,          // R$ por corte
  capacidadeCaminhao: 14000, // kg por viagem
  freteMinimo: 80,
  fretePorKm: 3.2,          // R$ por km rodado (ida e volta)
  freteSaida: 60,           // custo fixo de cada viagem
  freteGratisSaoLuisKg: 1000,
};

// Cidades atendidas a partir do depósito em São Luís (distância de ida, em km)
export const CIDADES = {
  "São Luís": 0, "São José de Ribamar": 25, "Paço do Lumiar": 22, "Raposa": 30, "Rosário": 70, "Santa Rita": 80,
  "Bacabeira": 60, "Itapecuru-Mirim": 110, "Barreirinhas": 250, "Bacabal": 240, "Santa Inês": 250, "Imperatriz": 630,
};

export const PRECOS_PADRAO = {
  VERGALHAO: 7.2, BARRA_REDONDA: 8.9, BARRA_QUADRADA: 9.1, BARRA_CHATA: 8.6, CANTONEIRA: 8.8,
  TUBO_REDONDO: 10.4, TUBO_QUADRADO: 10.2, TUBO_RETANGULAR: 10.2, PERFIL_W: 11.3, CHAPA: 8.4,
};

const arred2 = (n) => Math.round(n * 100) / 100;

export function formatarMoeda(v) {
  return Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatarPeso(kg) {
  return kg >= 1000
    ? `${(kg / 1000).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} t`
    : `${Number(kg).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg`;
}

export function formatarData(iso) {
  if (!iso) return "-";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

export function somarDias(iso, dias) {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function diferencaDias(inicio, fim) {
  return Math.round((Date.parse(`${fim.slice(0, 10)}T12:00:00Z`) - Date.parse(`${inicio.slice(0, 10)}T12:00:00Z`)) / 86400000);
}

export const pode = (perfil, area) => Boolean(PERFIS[perfil]?.areas.includes(area));

// ---------- Documento e telefone ----------

export const somenteDigitos = (t) => String(t || "").replace(/\D/g, "");

export function cpfValido(cpf) {
  const c = somenteDigitos(cpf);
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  const dv = (base) => {
    const soma = [...base].reduce((t, n, i) => t + Number(n) * (base.length + 1 - i), 0);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(c.slice(0, 9)) === Number(c[9]) && dv(c.slice(0, 10)) === Number(c[10]);
}

export function cnpjValido(cnpj) {
  const c = somenteDigitos(cnpj);
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  const dv = (base) => {
    const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const r = [...base].reduce((t, n, i) => t + Number(n) * pesos[i], 0) % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return dv(c.slice(0, 12)) === Number(c[12]) && dv(c.slice(0, 13)) === Number(c[13]);
}

export function formatarDocumento(doc) {
  const c = somenteDigitos(doc);
  if (c.length === 11) return c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if (c.length === 14) return c.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  return doc || "";
}

export function normalizarTelefone(t) {
  let d = somenteDigitos(t);
  if (d.startsWith("55") && d.length >= 12) d = d.slice(2);
  if (d.startsWith("0")) d = d.slice(1);
  return d;
}

export function telefoneValido(t) {
  const d = normalizarTelefone(t);
  return d.length === 11 ? d[2] === "9" : d.length === 10;
}

export function formatarTelefone(t) {
  const d = normalizarTelefone(t);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t || "";
}

export function validarCliente(c, clientes) {
  const erros = [];
  if (!c.nome || c.nome.trim().length < 3) erros.push("Informe o nome ou a razão social.");
  const doc = somenteDigitos(c.documento);
  if (doc && !(doc.length === 11 ? cpfValido(doc) : doc.length === 14 ? cnpjValido(doc) : false)) erros.push("CPF ou CNPJ inválido.");
  if (doc && clientes.some((x) => x.id !== c.id && somenteDigitos(x.documento) === doc)) erros.push("Já existe um cliente com este CPF/CNPJ.");
  if (!telefoneValido(c.telefone)) erros.push("Informe um telefone com DDD.");
  if (!(c.cidade in CIDADES)) erros.push("Escolha a cidade de entrega.");
  return erros;
}

// ---------- Itens e totais ----------

// Cada item guarda o preço por quilo do dia em que entrou no orçamento:
// um reajuste da tabela depois disso não muda orçamentos já feitos.
export function montarItem(produto, dados, precos) {
  const item = {
    produtoId: produto.id,
    quantidade: Number(dados.quantidade),
    comprimento: Number(dados.comprimento ?? produto.comprimento),
    cortes: Number(dados.cortes || 0),
    precoKg: precos[produto.familia],
  };
  if (produto.familia === "CHAPA") item.largura = Number(dados.largura ?? produto.largura);
  return item;
}

export function validarItem(produto, item) {
  const erros = [];
  if (!produto) return ["Escolha o produto."];
  if (!(item.quantidade > 0) || !Number.isInteger(item.quantidade)) erros.push("A quantidade precisa ser um número inteiro maior que zero.");
  if (produto.familia === "CHAPA") {
    if (!(item.largura > 0 && item.largura <= 3)) erros.push("Largura da chapa entre 0,01 e 3 m.");
    if (!(item.comprimento > 0 && item.comprimento <= 12)) erros.push("Comprimento da chapa entre 0,01 e 12 m.");
  } else if (!(item.comprimento > 0 && item.comprimento <= produto.comprimento)) {
    erros.push(`O comprimento vai de 0,01 a ${String(produto.comprimento).replace(".", ",")} m (barra comercial).`);
  }
  if (!(item.cortes >= 0) || !Number.isInteger(item.cortes)) erros.push("Cortes precisa ser um número inteiro.");
  return erros;
}

// Comprimento menor que a barra comercial exige corte em cada peça.
export function cortesSugeridos(produto, item) {
  if (produto.familia === "CHAPA") return 0;
  return item.comprimento < produto.comprimento ? item.quantidade : 0;
}

export function calcularItem(produto, item) {
  const peso = pesoItem(produto, item);
  const material = arred2(peso * item.precoKg);
  const cortes = arred2(item.cortes * REGRAS.precoCorte);
  return { peso, material, cortes, total: arred2(material + cortes) };
}

export function calcularFrete(pesoKg, cidade, retirada = false) {
  if (retirada || pesoKg <= 0) return { valor: 0, viagens: 0, observacao: retirada ? "Retirada no depósito" : "" };
  const viagens = Math.ceil(pesoKg / REGRAS.capacidadeCaminhao);
  const km = CIDADES[cidade] ?? 0;
  if (km === 0 && pesoKg >= REGRAS.freteGratisSaoLuisKg) return { valor: 0, viagens, observacao: "Grátis (São Luís, acima de 1 t)" };
  const porViagem = Math.max(REGRAS.freteMinimo, REGRAS.freteSaida + km * 2 * REGRAS.fretePorKm);
  return { valor: arred2(porViagem * viagens), viagens, observacao: `${viagens} ${viagens === 1 ? "viagem" : "viagens"} · ${km * 2} km rodados` };
}

export function prazoEntrega(cidade, retirada) {
  if (retirada) return "Retirada em até 1 dia útil";
  const km = CIDADES[cidade] ?? 0;
  if (km <= 40) return "1 dia útil";
  if (km <= 300) return "2 a 3 dias úteis";
  return "4 a 6 dias úteis";
}

export function situacaoDesconto(percentual) {
  if (!(percentual >= 0)) return { ok: false, mensagem: "Desconto inválido." };
  if (percentual > REGRAS.descontoMaximo) return { ok: false, mensagem: `O desconto máximo é de ${REGRAS.descontoMaximo}%.` };
  if (percentual > REGRAS.descontoVendedor) return { ok: true, precisaAprovacao: true, mensagem: `Acima de ${REGRAS.descontoVendedor}% o gerente precisa aprovar.` };
  return { ok: true, precisaAprovacao: false, mensagem: "" };
}

export function totalizar(orcamento, catalogo) {
  const linhas = orcamento.itens.map((i) => {
    const produto = catalogo.find((p) => p.id === i.produtoId);
    return { item: i, produto, ...calcularItem(produto, i) };
  });
  const peso = Math.round(linhas.reduce((t, l) => t + l.peso, 0) * 100) / 100;
  const material = arred2(linhas.reduce((t, l) => t + l.material, 0));
  const cortes = arred2(linhas.reduce((t, l) => t + l.cortes, 0));
  const subtotal = arred2(material + cortes);
  // O desconto vale sobre o material; corte e frete não têm desconto
  const desconto = arred2(material * (Number(orcamento.desconto) || 0) / 100);
  const frete = calcularFrete(peso, orcamento.cidade, orcamento.retirada);
  const total = arred2(subtotal - desconto + frete.valor);
  return { linhas, peso, material, cortes, subtotal, desconto, frete, total, precoMedioKg: peso ? arred2((material - desconto) / peso) : 0 };
}

export function validadeOrcamento(orcamento) {
  return somarDias(orcamento.data, REGRAS.validadeDias);
}

export function vencido(orcamento, hoje) {
  return (orcamento.status === "ENVIADO" || orcamento.status === "AGUARDANDO_APROVACAO") && validadeOrcamento(orcamento) < hoje;
}

// Enviados que precisam de um novo contato: sem resposta há 2 dias ou mais, ou vencendo amanhã.
export function acompanhamento(orcamentos, hoje) {
  return orcamentos.filter((o) => o.status === "ENVIADO")
    .map((o) => {
      const desdeEnvio = diferencaDias(o.enviadoEm || o.data, hoje);
      const ultimoContato = o.contatos?.length ? o.contatos.at(-1).data : o.enviadoEm || o.data;
      const semContato = diferencaDias(ultimoContato, hoje);
      const validade = validadeOrcamento(o);
      return { orcamento: o, desdeEnvio, semContato, validade, diasParaVencer: diferencaDias(hoje, validade) };
    })
    .filter((x) => x.semContato >= REGRAS.diasParaRetorno || x.diasParaVencer <= 1)
    .sort((a, b) => a.diasParaVencer - b.diasParaVencer || b.semContato - a.semContato);
}

// Reajuste da tabela: muda o preço daqui para a frente e guarda o histórico.
export function reajustar(precos, familias, percentual, data, usuario, historico) {
  if (!familias.length) throw new Error("Escolha pelo menos uma família.");
  if (!(Math.abs(percentual) > 0 && Math.abs(percentual) <= 30)) throw new Error("O reajuste precisa ficar entre -30% e 30%, diferente de zero.");
  for (const f of familias) {
    const de = precos[f];
    const para = arred2(de * (1 + percentual / 100));
    precos[f] = para;
    historico.push({ data, familia: f, de, para, percentual, usuario });
  }
}

// ---------- Indicadores ----------

export function indicadores(dados, inicio, fim) {
  const noPeriodo = dados.orcamentos.filter((o) => o.data >= inicio && o.data <= fim && o.status !== "RASCUNHO");
  const fechados = noPeriodo.filter((o) => o.status === "APROVADO");
  const perdidos = noPeriodo.filter((o) => o.status === "PERDIDO");
  const totais = new Map(fechados.map((o) => [o.id, totalizar(o, dados.catalogo)]));
  const faturamento = arred2([...totais.values()].reduce((t, x) => t + x.total, 0));
  const kg = Math.round([...totais.values()].reduce((t, x) => t + x.peso, 0));
  const material = [...totais.values()].reduce((t, x) => t + x.material - x.desconto, 0);
  const decididos = fechados.length + perdidos.length;
  return {
    emitidos: noPeriodo.length,
    fechados: fechados.length,
    perdidos: perdidos.length,
    conversao: decididos ? Math.round((1000 * fechados.length) / decididos) / 10 : 0,
    faturamento,
    kg,
    ticketMedio: fechados.length ? arred2(faturamento / fechados.length) : 0,
    precoMedioKg: kg ? arred2(material / kg) : 0,
    emAberto: noPeriodo.filter((o) => o.status === "ENVIADO" || o.status === "AGUARDANDO_APROVACAO").length,
  };
}

export function motivosDePerda(orcamentos, inicio, fim) {
  const perdidos = orcamentos.filter((o) => o.status === "PERDIDO" && o.data >= inicio && o.data <= fim);
  return MOTIVOS_PERDA.map((motivo) => {
    const n = perdidos.filter((o) => o.motivoPerda === motivo).length;
    return { motivo, quantidade: n, percentual: perdidos.length ? Math.round((1000 * n) / perdidos.length) / 10 : 0 };
  }).filter((x) => x.quantidade > 0).sort((a, b) => b.quantidade - a.quantidade);
}

export function kgPorFamilia(dados, inicio, fim) {
  const mapa = new Map();
  for (const o of dados.orcamentos) {
    if (o.status !== "APROVADO" || o.data < inicio || o.data > fim) continue;
    for (const l of totalizar(o, dados.catalogo).linhas) {
      const f = l.produto.familia;
      const atual = mapa.get(f) || { familia: FAMILIAS[f].nome, kg: 0, valor: 0 };
      atual.kg += l.peso;
      atual.valor += l.material;
      mapa.set(f, atual);
    }
  }
  return [...mapa.values()].map((x) => ({ ...x, kg: Math.round(x.kg), valor: arred2(x.valor) })).sort((a, b) => b.kg - a.kg);
}

export function rankingVendedores(dados, inicio, fim) {
  return dados.vendedores.map((v) => {
    const meus = dados.orcamentos.filter((o) => o.vendedorId === v.id && o.data >= inicio && o.data <= fim && o.status !== "RASCUNHO");
    const fechados = meus.filter((o) => o.status === "APROVADO");
    const decididos = fechados.length + meus.filter((o) => o.status === "PERDIDO").length;
    return {
      vendedor: v.nome,
      emitidos: meus.length,
      fechados: fechados.length,
      conversao: decididos ? Math.round((1000 * fechados.length) / decididos) / 10 : 0,
      faturamento: arred2(fechados.reduce((t, o) => t + totalizar(o, dados.catalogo).total, 0)),
    };
  }).sort((a, b) => b.faturamento - a.faturamento);
}

export function vendasPorMes(dados, hoje, meses = 6) {
  const [ano, mes] = hoje.split("-").map(Number);
  const lista = [];
  for (let i = meses - 1; i >= 0; i--) {
    const chave = new Date(Date.UTC(ano, mes - 1 - i, 1)).toISOString().slice(0, 7);
    const fechados = dados.orcamentos.filter((o) => o.status === "APROVADO" && (o.fechadoEm || o.data).startsWith(chave));
    const t = fechados.map((o) => totalizar(o, dados.catalogo));
    lista.push({ mes: chave, kg: Math.round(t.reduce((s, x) => s + x.peso, 0)), total: arred2(t.reduce((s, x) => s + x.total, 0)) });
  }
  return lista;
}

export function resumoCliente(dados, clienteId) {
  const meus = dados.orcamentos.filter((o) => o.clienteId === clienteId && o.status !== "RASCUNHO");
  const fechados = meus.filter((o) => o.status === "APROVADO");
  const totais = fechados.map((o) => totalizar(o, dados.catalogo));
  return {
    orcamentos: meus.length,
    fechados: fechados.length,
    comprado: arred2(totais.reduce((t, x) => t + x.total, 0)),
    kg: Math.round(totais.reduce((t, x) => t + x.peso, 0)),
    ultimaCompra: fechados.map((o) => o.fechadoEm || o.data).sort().at(-1) || null,
  };
}

// ---------- Mensagem ----------

const primeiroNome = (nome) => String(nome || "").trim().split(/\s+/)[0];

export function mensagemProposta(empresa, cliente, orcamento, totais, vendedor) {
  const linhas = totais.linhas.map((l) => {
    const n = l.item.quantidade;
    const medida = l.produto.familia === "CHAPA"
      ? `${n} ${n === 1 ? "chapa" : "chapas"} de ${String(l.item.largura).replace(".", ",")} x ${String(l.item.comprimento).replace(".", ",")} m`
      : `${n} ${n === 1 ? "barra" : "barras"} de ${String(l.item.comprimento).replace(".", ",")} m`;
    return `${l.produto.descricao}: ${medida}, ${formatarPeso(l.peso)}`;
  });
  return [
    `Olá, ${primeiroNome(cliente.contato || cliente.nome)}! Segue o orçamento nº ${orcamento.numero} da *${empresa}*:`,
    "",
    ...linhas,
    "",
    `Peso total: ${formatarPeso(totais.peso)}`,
    totais.desconto ? `Desconto: ${formatarMoeda(totais.desconto)}` : null,
    `Frete: ${totais.frete.valor ? formatarMoeda(totais.frete.valor) : totais.frete.observacao || "a combinar"}`,
    `*Total: ${formatarMoeda(totais.total)}*`,
    "",
    `Entrega: ${prazoEntrega(orcamento.cidade, orcamento.retirada)}. Válido até ${formatarData(validadeOrcamento(orcamento))}.`,
    "",
    `Qualquer dúvida, estou à disposição. ${vendedor.nome}`,
  ].filter((l) => l !== null).join("\n");
}

export function linkWhatsApp(telefone, mensagem) {
  return `https://wa.me/55${normalizarTelefone(telefone)}?text=${encodeURIComponent(mensagem)}`;
}

export function paraCSV(linhas, colunas) {
  const esc = (v) => {
    const t = String(v ?? "");
    return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return [colunas.map((c) => esc(c.titulo)).join(";"), ...linhas.map((l) => colunas.map((c) => esc(c.valor(l))).join(";"))].join("\n");
}
