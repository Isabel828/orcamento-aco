// Interface do sistema de orçamentos. Os dados ficam no armazenamento do navegador;
// as regras e os cálculos estão em aco.js e orcamento.js.

import { FAMILIAS, calcularPesoLivre, formulas, pesoChapaM2, validarMedidas } from "./aco.js";
import {
  CIDADES, MOTIVOS_PERDA, PERFIS, REGRAS, STATUS, acompanhamento, calcularItem, cortesSugeridos, formatarData,
  formatarDocumento, formatarMoeda, formatarPeso, formatarTelefone, indicadores, kgPorFamilia, linkWhatsApp, mensagemProposta,
  montarItem, motivosDePerda, normalizarTelefone, paraCSV, pode, prazoEntrega, rankingVendedores, reajustar, resumoCliente,
  situacaoDesconto, somarDias, somenteDigitos, totalizar, validadeOrcamento, validarCliente, validarItem, vencido, vendasPorMes,
} from "./orcamento.js";
import { EMPRESA, criarDemonstracao } from "./demonstracao.js";

const CHAVE = "aco:dados:v1";
const hoje = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);   // Brasília/Fortaleza

let dados = carregar();
let sessao = (() => { try { return JSON.parse(sessionStorage.getItem("aco:usuario")) || { perfil: "VENDEDOR", vendedorId: 1 }; } catch { return { perfil: "VENDEDOR", vendedorId: 1 }; } })();
let rascunho = null;   // orçamento em montagem na tela "Novo orçamento"

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (n, casas = 2) => Number(n).toLocaleString("pt-BR", { maximumFractionDigits: casas });
const pct = (n) => `${String(n).replace(".", ",")}%`;

function carregar() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE));
    if (salvo?.orcamentos && salvo.catalogo) return salvo;
  } catch { /* sem dados salvos */ }
  return criarDemonstracao(hoje());
}

function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch { avisar("Não foi possível salvar neste navegador."); }
}

const cliente = (id) => dados.clientes.find((c) => c.id === id);
const produto = (id) => dados.catalogo.find((p) => p.id === id);
const vendedor = (id) => dados.vendedores.find((v) => v.id === id);
const nomeUsuario = () => (sessao.perfil === "GERENTE" ? dados.gerente.nome : vendedor(sessao.vendedorId)?.nome);
const proximoId = (lista) => lista.reduce((m, x) => Math.max(m, x.id), 0) + 1;

function avisar(texto) {
  const a = $("aviso");
  a.textContent = texto;
  a.hidden = false;
  clearTimeout(avisar.t);
  avisar.t = setTimeout(() => { a.hidden = true; }, 3200);
}

function abrirJanela(titulo, corpo, acoes, largura) {
  $("janela-titulo").textContent = titulo;
  $("janela-corpo").innerHTML = corpo;
  $("janela-erro").textContent = "";
  $("janela-acoes").innerHTML = "";
  $("janela").style.width = largura || "";
  for (const a of acoes) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = a.texto;
    if (a.classe) b.className = a.classe;
    b.onclick = () => { const r = a.acao ? a.acao() : true; if (r !== false) $("janela").close(); };
    $("janela-acoes").appendChild(b);
  }
  $("janela").showModal();
}

const erroJanela = (texto) => { $("janela-erro").textContent = texto; return false; };

function resumo(itens) {
  const [principal, ...resto] = itens;
  return `<section class="resumo">
    <div class="resumo-principal"><span class="rotulo">${esc(principal[0])}</span><strong>${esc(principal[1])}</strong><span class="detalhe">${esc(principal[2])}</span></div>
    <div class="resumo-itens">${resto.map(([r, v, d]) => `<div class="resumo-item"><span class="rotulo">${esc(r)}</span><strong>${esc(v)}</strong><span class="detalhe">${esc(d)}</span></div>`).join("")}</div>
  </section>`;
}

function barras(lista, rotulo, valor, texto) {
  const maximo = Math.max(...lista.map(valor), 1);
  return lista.map((x) => `<div class="barra-h"><div class="topo-barra"><span>${esc(rotulo(x))}</span><span>${esc(texto(x))}</span></div>
    <div class="trilho"><div class="preenchido" style="width:${(100 * valor(x)) / maximo}%"></div></div></div>`).join("") || '<p class="nota">Sem dados no período.</p>';
}

function seloStatus(o) {
  const classe = { RASCUNHO: "", AGUARDANDO_APROVACAO: "aviso", ENVIADO: "ABERTO", APROVADO: "APROVADO", PERDIDO: "atraso" }[o.status];
  const texto = vencido(o, hoje()) ? "Vencido" : STATUS[o.status];
  return `<span class="selo ${vencido(o, hoje()) ? "" : classe}">${texto}</span>`;
}

function baixar(nome, conteudo, tipo = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob(["\ufeff" + conteudo], { type: tipo }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nome });
  a.click();
  URL.revokeObjectURL(url);
}

// Mostra a mensagem para conferir; clientes de demonstração têm telefone fictício.
function enviarWhatsApp(c, mensagem, aoEnviar) {
  const acoes = [{ texto: "Fechar" }, { texto: "Copiar mensagem", acao: () => {
    navigator.clipboard?.writeText(mensagem).then(() => avisar("Mensagem copiada."), () => avisar("Não foi possível copiar."));
    aoEnviar?.();
    return false;
  } }];
  if (!c.exemplo) acoes.push({ texto: "Abrir no WhatsApp", classe: "whatsapp", acao: () => { window.open(linkWhatsApp(c.telefone, mensagem), "_blank", "noopener"); aoEnviar?.(); return true; } });
  const nota = c.exemplo ? "Cliente de demonstração, com telefone fictício: o WhatsApp não é aberto. Cadastre um cliente com o seu número para testar o envio."
    : `Para ${esc(c.nome)} · ${formatarTelefone(c.telefone)}.`;
  abrirJanela("Mensagem pelo WhatsApp", `<div class="mensagem-previa">${esc(mensagem)}</div><p class="nota">${nota}</p>`, acoes);
}

// ---------- Navegação ----------

const AREAS = {
  painel: { titulo: "Painel", render: renderPainel },
  orcamentos: { titulo: "Orçamentos", render: renderOrcamentos },
  novo: { titulo: "Novo orçamento", render: renderNovo },
  acompanhamento: { titulo: "Acompanhamento", render: renderAcompanhamento },
  aprovacoes: { titulo: "Aprovações", render: renderAprovacoes },
  clientes: { titulo: "Clientes", render: renderClientes },
  precos: { titulo: "Tabela de preços", render: renderPrecos },
  calculadora: { titulo: "Calculadora de peso", render: renderCalculadora },
};

function areaAtual() {
  const pedida = location.hash.slice(1);
  return pode(sessao.perfil, pedida) ? pedida : PERFIS[sessao.perfil].areas[0];
}

function renderizar() {
  const area = areaAtual();
  const seguir = acompanhamento(meus(dados.orcamentos), hoje()).length;
  const aprovar = dados.orcamentos.filter((o) => o.status === "AGUARDANDO_APROVACAO").length;
  const grupos = [["Vendas", ["novo", "orcamentos", "acompanhamento", "clientes"]], ["Gestão", ["painel", "aprovacoes", "precos"]], ["Ferramentas", ["calculadora"]]];
  $("menu").innerHTML = grupos.map(([nome, areas]) => {
    const visiveis = areas.filter((a) => pode(sessao.perfil, a));
    if (!visiveis.length) return "";
    return `<div class="grupo-menu">${nome}</div>` + visiveis.map((a) => `<a href="#${a}" class="${a === area ? "ativo" : ""}"><span>${AREAS[a].titulo}</span>
      ${a === "acompanhamento" && seguir ? `<span class="contador" title="Orçamentos para retornar ao cliente">${seguir}</span>` : ""}
      ${a === "aprovacoes" && aprovar ? `<span class="contador" title="Descontos aguardando aprovação">${aprovar}</span>` : ""}</a>`).join("");
  }).join("");
  $("usuario-atual").innerHTML = dados.vendedores.map((v) => `<option value="V${v.id}">${esc(v.nome)} · Vendedor</option>`).join("") + `<option value="G">${esc(dados.gerente.nome)} · Gerente</option>`;
  $("usuario-atual").value = sessao.perfil === "GERENTE" ? "G" : `V${sessao.vendedorId}`;
  $("botao-dados").hidden = sessao.perfil !== "GERENTE";
  $("data-hoje").textContent = new Date(`${hoje()}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  $("conteudo").innerHTML = "";
  AREAS[area].render($("conteudo"));
  document.title = `${AREAS[area].titulo} · Orçamento de Aço`;
}

// O vendedor vê os próprios orçamentos; o gerente vê todos.
const meus = (lista) => (sessao.perfil === "GERENTE" ? lista : lista.filter((o) => o.vendedorId === sessao.vendedorId));

// ---------- Painel ----------

function graficoVendas(meses) {
  const largura = 560, altura = 230, base = altura - 28;
  const maximo = Math.max(...meses.map((m) => m.kg), 1);
  const passo = (largura - 30) / meses.length;
  const nomes = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  return `<svg viewBox="0 0 ${largura} ${altura}" role="img" aria-label="Toneladas vendidas por mês">
    <defs><linearGradient id="g-aco" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e08a35"/><stop offset="1" stop-color="#b8661c"/></linearGradient></defs>
    <line x1="20" x2="${largura}" y1="${base}" y2="${base}" stroke="#d6dde6"/>
    ${meses.map((m, i) => {
      const h = ((base - 40) * m.kg) / maximo;
      const x = 30 + i * passo + passo * 0.2;
      const w = passo * 0.6;
      return `<rect x="${x}" y="${base - h}" width="${w}" height="${h}" rx="2" fill="url(#g-aco)"><title>${formatarMoeda(m.total)}</title></rect>
        <text x="${x + w / 2}" y="${base - h - 8}" text-anchor="middle" font-size="12" fill="#1d2533">${num(m.kg / 1000, 1)} t</text>
        <text x="${x + w / 2}" y="${altura - 8}" text-anchor="middle" font-size="12" fill="#5f6b7a">${nomes[Number(m.mes.slice(5)) - 1]}</text>`;
    }).join("")}</svg>`;
}

function renderPainel(el) {
  const dias = renderPainel.dias || 30;
  const fim = hoje();
  const inicio = somarDias(fim, -(dias - 1));
  const ind = indicadores(dados, inicio, fim);
  const motivos = motivosDePerda(dados.orcamentos, inicio, fim);
  const familias = kgPorFamilia(dados, inicio, fim);
  const ranking = rankingVendedores(dados, inicio, fim);
  const seguir = acompanhamento(dados.orcamentos, fim);
  const frases = [];
  if (ind.fechados + ind.perdidos) frases.push(`${pct(ind.conversao)} dos orçamentos decididos foram fechados (${ind.fechados} de ${ind.fechados + ind.perdidos}).`);
  if (motivos[0]) frases.push(`O principal motivo de perda é "${motivos[0].motivo.toLowerCase()}" (${pct(motivos[0].percentual)} das perdas).`);
  if (familias[0]) frases.push(`${familias[0].familia} é o que mais sai em peso: ${formatarPeso(familias[0].kg)} no período.`);
  if (ind.precoMedioKg) frases.push(`Preço médio vendido: ${formatarMoeda(ind.precoMedioKg)} por kg, já com descontos.`);
  if (seguir.length) frases.push(`${seguir.length} ${seguir.length === 1 ? "orçamento enviado precisa" : "orçamentos enviados precisam"} de retorno ao cliente.`);
  const ultimo = dados.historicoPrecos.at(-1);
  if (ultimo) frases.push(`Último reajuste da tabela: ${pct(ultimo.percentual)} em ${formatarData(ultimo.data)}.`);
  el.innerHTML = `
    <div class="cabecalho-secao"><div><h1>Painel</h1><p class="subtitulo">Vendas fechadas, conversão e por que os orçamentos são perdidos.</p></div>
      <div class="filtros"><label class="nota">Período</label><select id="dias"><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option><option value="180">Últimos 180 dias</option></select>
      <button type="button" id="csv">Exportar (CSV)</button></div></div>
    ${resumo([
      ["Vendas fechadas", formatarMoeda(ind.faturamento), `${ind.fechados} orçamentos em ${dias} dias`],
      ["Peso vendido", formatarPeso(ind.kg), "pelo peso teórico"],
      ["Conversão", pct(ind.conversao), `${ind.fechados} de ${ind.fechados + ind.perdidos} decididos`],
      ["Ticket médio", formatarMoeda(ind.ticketMedio), "por orçamento fechado"],
      ["Preço médio", `${formatarMoeda(ind.precoMedioKg)}/kg`, "com desconto"],
      ["Em aberto", String(ind.emAberto), "enviados ou aguardando"],
    ])}
    <div class="painel-meio">
      <section class="cartao"><div class="cartao-topo"><h2>Peso vendido por mês</h2><span class="nota">orçamentos fechados</span></div><div class="grafico">${graficoVendas(vendasPorMes(dados, fim, 6))}</div></section>
      <section class="cartao cor-vermelha"><h2>Motivos de perda</h2>${barras(motivos, (x) => x.motivo, (x) => x.quantidade, (x) => `${x.quantidade} · ${pct(x.percentual)}`)}</section>
    </div>
    <section class="cartao"><h2>Leitura do período</h2><ul class="diagnostico duas">${frases.map((f) => `<li>${esc(f)}</li>`).join("") || "<li>Sem dados no período.</li>"}</ul></section>
    <div class="duas-colunas">
      <section class="cartao cor-laranja"><h2>Peso por família de produto</h2>${barras(familias, (x) => x.familia, (x) => x.kg, (x) => `${formatarPeso(x.kg)} · ${formatarMoeda(x.valor)}`)}</section>
      <section class="cartao"><h2>Vendedores</h2><table class="tabela"><thead><tr><th>Vendedor</th><th class="numero">Emitidos</th><th class="numero">Fechados</th><th class="numero">Conversão</th><th class="numero">Vendas</th></tr></thead>
        <tbody>${ranking.map((r) => `<tr><td>${esc(r.vendedor)}</td><td class="numero">${r.emitidos}</td><td class="numero">${r.fechados}</td><td class="numero">${pct(r.conversao)}</td><td class="numero">${formatarMoeda(r.faturamento)}</td></tr>`).join("")}</tbody></table></section>
    </div>`;
  $("dias").value = String(dias);
  $("dias").onchange = (e) => { renderPainel.dias = Number(e.target.value); renderizar(); };
  $("csv").onclick = () => baixar(`vendas-${inicio}-a-${fim}.csv`, paraCSV(dados.orcamentos.filter((o) => o.data >= inicio && o.data <= fim && o.status !== "RASCUNHO"), [
    { titulo: "Número", valor: (o) => o.numero }, { titulo: "Data", valor: (o) => formatarData(o.data) }, { titulo: "Cliente", valor: (o) => cliente(o.clienteId)?.nome },
    { titulo: "Vendedor", valor: (o) => vendedor(o.vendedorId)?.nome }, { titulo: "Situação", valor: (o) => STATUS[o.status] },
    { titulo: "Peso (kg)", valor: (o) => String(totalizar(o, dados.catalogo).peso).replace(".", ",") },
    { titulo: "Total", valor: (o) => totalizar(o, dados.catalogo).total.toFixed(2).replace(".", ",") }, { titulo: "Motivo da perda", valor: (o) => o.motivoPerda || "" },
  ]));
}

// ---------- Orçamentos ----------

function renderOrcamentos(el) {
  const filtro = renderOrcamentos.filtro || "TODOS";
  const busca = (renderOrcamentos.busca || "").toLowerCase();
  const lista = meus(dados.orcamentos)
    .filter((o) => filtro === "TODOS" || (filtro === "VENCIDO" ? vencido(o, hoje()) : o.status === filtro))
    .filter((o) => !busca || o.numero.includes(busca) || cliente(o.clienteId)?.nome.toLowerCase().includes(busca))
    .sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);
  el.innerHTML = `
    <div class="cabecalho-secao"><div><h1>Orçamentos</h1><p class="subtitulo">${sessao.perfil === "GERENTE" ? "Todos os vendedores" : "Seus orçamentos"} · ${lista.length} encontrados</p></div>
      <div class="filtros"><input id="busca" placeholder="Número ou cliente" value="${esc(renderOrcamentos.busca || "")}">
        <select id="filtro"><option value="TODOS">Todas as situações</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}<option value="VENCIDO">Vencidos</option></select>
        <a class="botao primario" href="#novo">Novo orçamento</a></div></div>
    <section class="cartao"><div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Número</th><th>Data</th><th>Cliente</th><th>Vendedor</th><th class="numero">Peso</th><th class="numero">Total</th><th>Situação</th><th>Validade</th></tr></thead>
      <tbody>${lista.slice(0, 80).map((o) => {
        const t = totalizar(o, dados.catalogo);
        return `<tr class="clicavel" data-orc="${o.id}"><td class="sem-quebra"><strong>${o.numero}</strong></td><td>${formatarData(o.data)}</td><td>${esc(cliente(o.clienteId)?.nome)}</td>
          <td>${esc(vendedor(o.vendedorId)?.nome.split(" ")[0])}</td><td class="numero">${formatarPeso(t.peso)}</td><td class="numero">${formatarMoeda(t.total)}</td>
          <td>${seloStatus(o)}</td><td>${o.status === "ENVIADO" || o.status === "AGUARDANDO_APROVACAO" ? formatarData(validadeOrcamento(o)) : "-"}</td></tr>`;
      }).join("") || '<tr><td colspan="8" class="vazio">Nenhum orçamento.</td></tr>'}</tbody></table></div>
      ${lista.length > 80 ? '<p class="nota">Mostrando os 80 mais recentes. Use a busca para encontrar outros.</p>' : ""}</section>`;
  $("filtro").value = filtro;
  $("filtro").onchange = (e) => { renderOrcamentos.filtro = e.target.value; renderizar(); };
  $("busca").oninput = (e) => { renderOrcamentos.busca = e.target.value; clearTimeout(renderOrcamentos.t); renderOrcamentos.t = setTimeout(() => { renderizar(); $("busca").focus(); $("busca").setSelectionRange(99, 99); }, 300); };
  el.querySelectorAll("[data-orc]").forEach((tr) => { tr.onclick = () => janelaOrcamento(dados.orcamentos.find((o) => o.id === Number(tr.dataset.orc))); });
}

function tabelaItens(t) {
  return `<table class="tabela itens-orc"><thead><tr><th>Produto</th><th>Quantidade e medida</th><th class="numero">Peso</th><th class="numero">R$/kg</th><th class="numero">Cortes</th><th class="numero">Total</th></tr></thead>
    <tbody>${t.linhas.map((l) => `<tr><td>${esc(l.produto.descricao)}</td>
      <td>${l.produto.familia === "CHAPA" ? `${l.item.quantidade} × ${num(l.item.largura)} × ${num(l.item.comprimento)} m` : `${l.item.quantidade} × ${num(l.item.comprimento)} m`}</td>
      <td class="numero">${formatarPeso(l.peso)}</td><td class="numero">${formatarMoeda(l.item.precoKg)}</td><td class="numero">${l.item.cortes ? `${l.item.cortes} · ${formatarMoeda(l.cortes)}` : "-"}</td>
      <td class="numero">${formatarMoeda(l.total)}</td></tr>`).join("")}</tbody></table>`;
}

function blocoTotais(t, o) {
  return `<dl class="totais">
    <dt>Peso total</dt><dd>${formatarPeso(t.peso)}</dd>
    <dt>Material</dt><dd>${formatarMoeda(t.material)}</dd>
    ${t.cortes ? `<dt>Cortes</dt><dd>${formatarMoeda(t.cortes)}</dd>` : ""}
    ${t.desconto ? `<dt>Desconto (${pct(o.desconto)})</dt><dd>- ${formatarMoeda(t.desconto)}</dd>` : ""}
    <dt>Frete</dt><dd>${t.frete.valor ? formatarMoeda(t.frete.valor) : esc(t.frete.observacao || "-")}</dd>
    <dt class="total">Total</dt><dd class="total">${formatarMoeda(t.total)}</dd>
    <dt>Preço médio</dt><dd>${formatarMoeda(t.precoMedioKg)}/kg</dd></dl>`;
}

function janelaOrcamento(o) {
  const c = cliente(o.clienteId);
  const t = totalizar(o, dados.catalogo);
  const aberto = o.status === "ENVIADO";
  const acoes = [{ texto: "Fechar" }, { texto: "Duplicar", acao: () => { duplicar(o); return true; } }, { texto: "Proposta (imprimir/PDF)", acao: () => { imprimirProposta(o); return false; } }];
  if (o.status === "ENVIADO" || o.status === "APROVADO") acoes.push({ texto: "WhatsApp", classe: "whatsapp", acao: () => { setTimeout(() => enviarWhatsApp(c, mensagemProposta(EMPRESA.nome, c, o, t, vendedor(o.vendedorId)))); return true; } });
  if (aberto) {
    acoes.push({ texto: "Perdido", acao: () => { setTimeout(() => janelaPerda(o)); return true; } });
    acoes.push({ texto: "Fechado", classe: "primario", acao: () => { fechar(o); return true; } });
  }
  abrirJanela(`Orçamento ${o.numero}`, `<div class="ficha">
    <dl><dt>Cliente</dt><dd>${esc(c?.nome)} · ${formatarTelefone(c?.telefone)}</dd><dt>Entrega</dt><dd>${o.retirada ? "Retirada no depósito" : esc(o.cidade)} · ${prazoEntrega(o.cidade, o.retirada)}</dd>
    <dt>Vendedor</dt><dd>${esc(vendedor(o.vendedorId)?.nome)}${o.aprovadoPor ? ` · desconto aprovado por ${esc(o.aprovadoPor)}` : ""}</dd>
    <dt>Situação</dt><dd>${seloStatus(o)} ${o.status === "PERDIDO" ? `· ${esc(o.motivoPerda)}` : ""}${o.status === "APROVADO" ? `· fechado em ${formatarData(o.fechadoEm)}` : ""}${o.status === "ENVIADO" ? `· válido até ${formatarData(validadeOrcamento(o))}` : ""}</dd></dl>
    ${tabelaItens(t)}${blocoTotais(t, o)}
    ${(o.contatos || []).length ? `<h3>Contatos</h3><ul class="contatos">${o.contatos.map((x) => `<li><strong>${formatarData(x.data)}</strong> ${esc(x.nota)}</li>`).join("")}</ul>` : ""}</div>`, acoes, "min(860px, 96vw)");
}

function fechar(o) {
  o.status = "APROVADO";
  o.fechadoEm = hoje();
  salvar(); avisar(`Orçamento ${o.numero} fechado.`); renderizar();
}

function janelaPerda(o) {
  abrirJanela(`Orçamento ${o.numero} perdido`, `<div class="campos"><label class="inteiro">Motivo <select id="pd-motivo">${MOTIVOS_PERDA.map((m) => `<option>${m}</option>`).join("")}</select></label>
    <label class="inteiro">Observação (opcional) <input id="pd-obs" maxlength="120" placeholder="Ex.: concorrente cobrou R$ 7,10/kg"></label></div>
    <p class="nota">O motivo entra no painel e ajuda a decidir preço, frete e prazo.</p>`,
  [{ texto: "Cancelar" }, { texto: "Registrar perda", classe: "primario", acao: () => {
    o.status = "PERDIDO";
    o.motivoPerda = $("pd-motivo").value;
    o.perdidoEm = hoje();
    if ($("pd-obs").value.trim()) (o.contatos = o.contatos || []).push({ data: hoje(), nota: `Perdido: ${$("pd-obs").value.trim()}` });
    salvar(); avisar("Perda registrada."); renderizar();
    return true;
  } }]);
}

function duplicar(o) {
  // A cópia usa os preços de hoje: o orçamento antigo pode ter sido feito antes de um reajuste
  rascunho = { clienteId: o.clienteId, cidade: o.cidade, retirada: o.retirada, desconto: 0, observacao: "",
    itens: o.itens.map((i) => ({ ...i, precoKg: dados.precos[produto(i.produtoId).familia] })) };
  location.hash = "novo";
  avisar("Orçamento copiado com os preços de hoje.");
}

// ---------- Proposta para imprimir ----------

function imprimirProposta(o) {
  const c = cliente(o.clienteId);
  const t = totalizar(o, dados.catalogo);
  $("proposta").innerHTML = `
    <header class="proposta-topo"><div><strong>${esc(EMPRESA.nome)}</strong><span>${esc(EMPRESA.cidade)} · ${esc(EMPRESA.telefone)}</span></div>
      <div class="proposta-numero"><span>Proposta comercial</span><strong>Nº ${o.numero}</strong><span>${formatarData(o.data)}</span></div></header>
    <section class="proposta-bloco"><h3>Cliente</h3><p>${esc(c.nome)}${c.documento ? ` · ${formatarDocumento(c.documento)}` : ""}<br>${formatarTelefone(c.telefone)} · ${esc(o.retirada ? "Retirada no depósito" : o.cidade)}</p></section>
    ${tabelaItens(t)}
    <div class="proposta-rodape">
      <section class="proposta-bloco"><h3>Condições</h3><ul>
        <li>Validade: até ${formatarData(validadeOrcamento(o))} (preço do aço sujeito a reajuste).</li>
        <li>Entrega: ${prazoEntrega(o.cidade, o.retirada)}${t.frete.viagens > 1 ? `, em ${t.frete.viagens} viagens` : ""}.</li>
        <li>Pagamento: Pix, boleto ou cartão. Faturamento para empresas mediante análise.</li>
        <li>Pesos teóricos, calculados com densidade de 7.850 kg/m³; o peso real pode variar dentro da tolerância da norma.</li></ul></section>
      ${blocoTotais(t, o)}</div>
    <p class="proposta-assinatura">${esc(vendedor(o.vendedorId)?.nome)} · Vendas</p>
    <p class="proposta-aviso">Documento de demonstração gerado por um projeto de portfólio. Empresa e cliente fictícios.</p>`;
  window.print();
}

// ---------- Novo orçamento ----------

function novoRascunho() {
  return { clienteId: null, cidade: "São Luís", retirada: false, desconto: 0, observacao: "", itens: [] };
}

function renderNovo(el) {
  rascunho = rascunho || novoRascunho();
  const r = rascunho;
  const t = totalizar({ ...r, data: hoje() }, dados.catalogo);
  const desc = situacaoDesconto(Number(r.desconto));
  const familiaSel = renderNovo.familia || "VERGALHAO";
  const produtos = dados.catalogo.filter((p) => p.familia === familiaSel);
  el.innerHTML = `
    <div class="cabecalho-secao"><div><h1>Novo orçamento</h1><p class="subtitulo">O peso é calculado pelas medidas; o preço usa a tabela de hoje (${formatarData(hoje())}).</p></div>
      <button type="button" id="limpar">Limpar</button></div>
    <div class="montagem">
      <div>
        <section class="cartao"><h2>Cliente e entrega</h2><div class="campos">
          <label class="inteiro">Cliente <div class="linha-campo"><select id="nv-cliente"><option value="">Escolha o cliente</option>${[...dados.clientes].sort((a, b) => a.nome.localeCompare(b.nome)).map((c) => `<option value="${c.id}" ${c.id === r.clienteId ? "selected" : ""}>${esc(c.nome)}</option>`).join("")}</select>
            <button type="button" id="nv-novo-cliente">Novo cliente</button></div></label>
          <label>Cidade de entrega <select id="nv-cidade" ${r.retirada ? "disabled" : ""}>${Object.keys(CIDADES).map((c) => `<option ${c === r.cidade ? "selected" : ""}>${c}</option>`).join("")}</select></label>
          <label class="caixa"><input type="checkbox" id="nv-retirada" ${r.retirada ? "checked" : ""}> Cliente retira no depósito</label></div></section>
        <section class="cartao"><h2>Adicionar produto</h2><div class="campos">
          <label>Família <select id="nv-familia">${Object.entries(FAMILIAS).map(([k, f]) => `<option value="${k}" ${k === familiaSel ? "selected" : ""}>${f.nome}</option>`).join("")}</select></label>
          <label>Produto <select id="nv-produto">${produtos.map((p) => `<option value="${p.id}">${esc(p.descricao)}</option>`).join("")}</select></label>
          <label>Quantidade (${familiaSel === "CHAPA" ? "chapas" : "barras"}) <input type="number" id="nv-qtd" min="1" step="1" value="1"></label>
          ${familiaSel === "CHAPA" ? `<label>Largura × comprimento (m) <div class="linha-campo"><input type="number" id="nv-largura" step="0.01" min="0.01" value="1.2"><input type="number" id="nv-comp" step="0.01" min="0.01" value="3"></div></label>`
            : `<label>Comprimento de cada peça (m) <input type="number" id="nv-comp" step="0.01" min="0.01"></label>`}
          <label>Cortes <input type="number" id="nv-cortes" min="0" step="1" value="0"></label>
          <div class="previa-item inteiro" id="nv-previa"></div></div>
          <div class="acoes-direita"><button type="button" class="primario" id="nv-adicionar">Adicionar ao orçamento</button></div></section>
        <section class="cartao"><h2>Itens</h2>
          ${r.itens.length ? `<table class="tabela itens-orc"><thead><tr><th>Produto</th><th>Quantidade</th><th class="numero">Peso</th><th class="numero">R$/kg</th><th class="numero">Total</th><th></th></tr></thead>
            <tbody>${t.linhas.map((l, i) => `<tr><td>${esc(l.produto.descricao)}</td><td>${l.produto.familia === "CHAPA" ? `${l.item.quantidade} × ${num(l.item.largura)} × ${num(l.item.comprimento)} m` : `${l.item.quantidade} × ${num(l.item.comprimento)} m`}${l.item.cortes ? ` · ${l.item.cortes} cortes` : ""}</td>
              <td class="numero">${formatarPeso(l.peso)}</td><td class="numero">${formatarMoeda(l.item.precoKg)}</td><td class="numero">${formatarMoeda(l.total)}</td>
              <td class="acoes"><button type="button" class="pequeno" data-remover="${i}">Remover</button></td></tr>`).join("")}</tbody></table>`
            : '<p class="vazio">Nenhum item ainda. Escolha o produto acima.</p>'}</section>
      </div>
      <aside class="cartao resumo-orc"><h2>Resumo</h2>
        ${blocoTotais(t, r)}
        <label class="campo-desconto">Desconto sobre o material (%) <input type="number" id="nv-desconto" min="0" max="${REGRAS.descontoMaximo}" step="0.5" value="${r.desconto}"></label>
        <p class="nota ${desc.ok ? (desc.precisaAprovacao ? "alerta" : "") : "erro"}">${esc(desc.mensagem || `Até ${REGRAS.descontoVendedor}% sem aprovação.`)}</p>
        <p class="nota">Entrega: ${r.retirada ? "retirada no depósito" : esc(r.cidade)} · ${prazoEntrega(r.cidade, r.retirada)}${t.frete.observacao ? `<br>${esc(t.frete.observacao)}` : ""}<br>Válido por ${REGRAS.validadeDias} dias.</p>
        <label class="inteiro">Observação para o cliente <textarea id="nv-obs" rows="2" maxlength="200">${esc(r.observacao)}</textarea></label>
        <p class="erro" id="nv-erro"></p>
        <button type="button" class="primario largo" id="nv-salvar">${desc.precisaAprovacao ? "Enviar para aprovação" : "Salvar e enviar ao cliente"}</button>
        <button type="button" class="largo" id="nv-rascunho">Salvar como rascunho</button>
      </aside>
    </div>`;
  const ler = () => {
    const p = produto(Number($("nv-produto").value));
    const comp = $("nv-comp").value === "" ? p.comprimento : Number($("nv-comp").value);
    const item = montarItem(p, { quantidade: Number($("nv-qtd").value), comprimento: comp, largura: $("nv-largura") ? Number($("nv-largura").value) : undefined, cortes: Number($("nv-cortes").value) }, dados.precos);
    return { p, item };
  };
  const previa = () => {
    const { p, item } = ler();
    if (p.familia !== "CHAPA") $("nv-comp").placeholder = `barra de ${num(p.comprimento)} m`;
    const erros = validarItem(p, item);
    if (erros.length) { $("nv-previa").innerHTML = `<span class="erro">${esc(erros[0])}</span>`; return; }
    const c = calcularItem(p, item);
    const sugestao = cortesSugeridos(p, item);
    $("nv-previa").innerHTML = `<span><strong>${p.familia === "CHAPA" ? `${num(p.kgm2)} kg/m²` : `${num(p.kgm, 3)} kg/m`}</strong> · peso ${formatarPeso(c.peso)} · ${formatarMoeda(item.precoKg)}/kg · <strong>${formatarMoeda(c.total)}</strong></span>
      ${sugestao && !item.cortes ? `<span class="alerta">Peças menores que a barra de ${num(p.comprimento)} m: sugerimos ${sugestao} cortes.</span>` : ""}`;
  };
  ["nv-produto", "nv-qtd", "nv-comp", "nv-largura", "nv-cortes"].forEach((id) => { if ($(id)) $(id).oninput = previa; });
  previa();
  $("nv-familia").onchange = (e) => { renderNovo.familia = e.target.value; renderizar(); };
  $("nv-cliente").onchange = (e) => { r.clienteId = Number(e.target.value) || null; const c = cliente(r.clienteId); if (c) r.cidade = c.cidade; renderizar(); };
  $("nv-novo-cliente").onclick = () => janelaCliente(null, (c) => { r.clienteId = c.id; r.cidade = c.cidade; });
  $("nv-cidade").onchange = (e) => { r.cidade = e.target.value; renderizar(); };
  $("nv-retirada").onchange = (e) => { r.retirada = e.target.checked; renderizar(); };
  $("nv-desconto").onchange = (e) => { r.desconto = Number(e.target.value) || 0; renderizar(); };
  $("nv-obs").oninput = (e) => { r.observacao = e.target.value; };
  $("limpar").onclick = () => { rascunho = novoRascunho(); renderizar(); };
  $("nv-adicionar").onclick = () => {
    const { p, item } = ler();
    if (!item.cortes) item.cortes = cortesSugeridos(p, item);
    const erros = validarItem(p, item);
    if (erros.length) return avisar(erros[0]);
    r.itens.push(item);
    avisar(`${p.descricao} adicionado.`);
    renderizar();
  };
  el.querySelectorAll("[data-remover]").forEach((b) => { b.onclick = () => { r.itens.splice(Number(b.dataset.remover), 1); renderizar(); }; });
  const gravar = (comoRascunho) => {
    if (!r.clienteId) { $("nv-erro").textContent = "Escolha o cliente."; return; }
    if (!r.itens.length) { $("nv-erro").textContent = "Adicione pelo menos um produto."; return; }
    if (!desc.ok) { $("nv-erro").textContent = desc.mensagem; return; }
    const id = proximoId(dados.orcamentos);
    const o = { ...r, id, numero: `${hoje().slice(0, 4)}-${String(id).padStart(4, "0")}`, data: hoje(), vendedorId: sessao.perfil === "GERENTE" ? 1 : sessao.vendedorId, contatos: [],
      status: comoRascunho ? "RASCUNHO" : desc.precisaAprovacao ? "AGUARDANDO_APROVACAO" : "ENVIADO" };
    if (o.status === "ENVIADO") o.enviadoEm = hoje();
    dados.orcamentos.push(o);
    rascunho = null;
    salvar();
    location.hash = "orcamentos";
    if (o.status === "ENVIADO") setTimeout(() => enviarWhatsApp(cliente(o.clienteId), mensagemProposta(EMPRESA.nome, cliente(o.clienteId), o, totalizar(o, dados.catalogo), vendedor(o.vendedorId))), 50);
    avisar(o.status === "AGUARDANDO_APROVACAO" ? `Orçamento ${o.numero} enviado para aprovação do gerente.` : `Orçamento ${o.numero} salvo.`);
  };
  $("nv-salvar").onclick = () => gravar(false);
  $("nv-rascunho").onclick = () => gravar(true);
}

// ---------- Acompanhamento ----------

function renderAcompanhamento(el) {
  const lista = acompanhamento(meus(dados.orcamentos), hoje());
  const rascunhos = meus(dados.orcamentos).filter((o) => o.status === "RASCUNHO");
  el.innerHTML = `
    <div class="cabecalho-secao"><div><h1>Acompanhamento</h1><p class="subtitulo">Orçamentos enviados sem resposta há ${REGRAS.diasParaRetorno} dias ou mais, ou que vencem até amanhã.</p></div></div>
    <section class="cartao"><table class="tabela"><thead><tr><th>Orçamento</th><th>Cliente</th><th class="numero">Total</th><th>Último contato</th><th>Validade</th><th></th></tr></thead>
      <tbody>${lista.map((x) => {
        const o = x.orcamento;
        return `<tr><td class="sem-quebra"><strong>${o.numero}</strong><div class="nota">${formatarData(o.data)}</div></td><td>${esc(cliente(o.clienteId)?.nome)}<div class="nota">${esc(vendedor(o.vendedorId)?.nome)}</div></td>
          <td class="numero">${formatarMoeda(totalizar(o, dados.catalogo).total)}</td><td>há ${x.semContato} ${x.semContato === 1 ? "dia" : "dias"}</td>
          <td><span class="selo ${x.diasParaVencer <= 0 ? "atraso" : x.diasParaVencer <= 1 ? "aviso" : ""}">${x.diasParaVencer < 0 ? "vencido" : x.diasParaVencer === 0 ? "vence hoje" : `vence em ${x.diasParaVencer} ${x.diasParaVencer === 1 ? "dia" : "dias"}`}</span></td>
          <td class="acoes"><button class="pequeno whatsapp" data-cobrar="${o.id}">Mensagem</button><button class="pequeno" data-contato="${o.id}">Registrar contato</button><button class="pequeno" data-ver="${o.id}">Abrir</button></td></tr>`;
      }).join("") || '<tr><td colspan="6" class="vazio">Nenhum retorno pendente.</td></tr>'}</tbody></table></section>
    ${rascunhos.length ? `<section class="cartao"><h2>Rascunhos</h2><table class="tabela"><tbody>${rascunhos.map((o) => `<tr class="clicavel" data-ver="${o.id}"><td>${o.numero}</td><td>${esc(cliente(o.clienteId)?.nome)}</td><td class="numero">${formatarMoeda(totalizar(o, dados.catalogo).total)}</td></tr>`).join("")}</tbody></table></section>` : ""}`;
  const orc = (id) => dados.orcamentos.find((o) => o.id === Number(id));
  el.querySelectorAll("[data-ver]").forEach((b) => { b.onclick = () => janelaOrcamento(orc(b.dataset.ver)); });
  el.querySelectorAll("[data-cobrar]").forEach((b) => {
    b.onclick = () => {
      const o = orc(b.dataset.cobrar);
      const c = cliente(o.clienteId);
      enviarWhatsApp(c, `Olá, ${(c.contato || c.nome).split(" ")[0]}! Aqui é ${nomeUsuario()}, da *${EMPRESA.nome}*. Conseguiu ver o orçamento nº ${o.numero}? Ele vale até ${formatarData(validadeOrcamento(o))}. Se quiser, ajusto quantidade, prazo ou forma de pagamento.`,
        () => { registrarContato(o, "Mensagem de retorno pelo WhatsApp."); });
    };
  });
  el.querySelectorAll("[data-contato]").forEach((b) => { b.onclick = () => janelaContato(orc(b.dataset.contato)); });
}

function registrarContato(o, nota) {
  (o.contatos = o.contatos || []).push({ data: hoje(), nota });
  salvar(); renderizar();
}

function janelaContato(o) {
  abrirJanela(`Contato · ${o.numero}`, `<div class="campos"><label class="inteiro">O que o cliente disse <input id="ct-nota" maxlength="140" placeholder="Ex.: vai decidir na sexta, pediu prazo de 30 dias"></label></div>`,
    [{ texto: "Cancelar" }, { texto: "Registrar", classe: "primario", acao: () => {
      const nota = $("ct-nota").value.trim();
      if (!nota) return erroJanela("Escreva um resumo do contato.");
      registrarContato(o, nota); avisar("Contato registrado.");
      return true;
    } }]);
}

// ---------- Aprovações (gerente) ----------

function renderAprovacoes(el) {
  const lista = dados.orcamentos.filter((o) => o.status === "AGUARDANDO_APROVACAO");
  el.innerHTML = `
    <div class="cabecalho-secao"><div><h1>Aprovações</h1><p class="subtitulo">Descontos acima de ${REGRAS.descontoVendedor}% precisam do gerente. O máximo é ${REGRAS.descontoMaximo}%.</p></div></div>
    <section class="cartao"><table class="tabela"><thead><tr><th>Orçamento</th><th>Cliente</th><th>Vendedor</th><th class="numero">Desconto</th><th class="numero">Preço médio</th><th class="numero">Total</th><th></th></tr></thead>
      <tbody>${lista.map((o) => {
        const t = totalizar(o, dados.catalogo);
        return `<tr><td><strong>${o.numero}</strong></td><td>${esc(cliente(o.clienteId)?.nome)}</td><td>${esc(vendedor(o.vendedorId)?.nome)}</td>
          <td class="numero">${pct(o.desconto)} · ${formatarMoeda(t.desconto)}</td><td class="numero">${formatarMoeda(t.precoMedioKg)}/kg</td><td class="numero">${formatarMoeda(t.total)}</td>
          <td class="acoes"><button class="pequeno" data-ver="${o.id}">Ver itens</button><button class="pequeno" data-recusar="${o.id}">Reduzir para ${REGRAS.descontoVendedor}%</button><button class="pequeno primario" data-aprovar="${o.id}">Aprovar</button></td></tr>`;
      }).join("") || '<tr><td colspan="7" class="vazio">Nenhum desconto aguardando aprovação.</td></tr>'}</tbody></table></section>`;
  const orc = (id) => dados.orcamentos.find((o) => o.id === Number(id));
  el.querySelectorAll("[data-ver]").forEach((b) => { b.onclick = () => janelaOrcamento(orc(b.dataset.ver)); });
  el.querySelectorAll("[data-aprovar]").forEach((b) => {
    b.onclick = () => { const o = orc(b.dataset.aprovar); Object.assign(o, { status: "ENVIADO", enviadoEm: hoje(), aprovadoPor: dados.gerente.nome }); salvar(); avisar(`Desconto do ${o.numero} aprovado. O vendedor já pode enviar.`); renderizar(); };
  });
  el.querySelectorAll("[data-recusar]").forEach((b) => {
    b.onclick = () => { const o = orc(b.dataset.recusar); Object.assign(o, { status: "ENVIADO", enviadoEm: hoje(), desconto: REGRAS.descontoVendedor }); (o.contatos = o.contatos || []).push({ data: hoje(), nota: `Gerente reduziu o desconto para ${REGRAS.descontoVendedor}%.` }); salvar(); avisar("Desconto reduzido."); renderizar(); };
  });
}

// ---------- Clientes ----------

function renderClientes(el) {
  const busca = (renderClientes.busca || "").toLowerCase();
  const lista = dados.clientes.filter((c) => !busca || c.nome.toLowerCase().includes(busca)).map((c) => ({ c, r: resumoCliente(dados, c.id) }))
    .sort((a, b) => b.r.comprado - a.r.comprado);
  el.innerHTML = `
    <div class="cabecalho-secao"><div><h1>Clientes</h1><p class="subtitulo">Ordenados pelo valor comprado.</p></div>
      <div class="filtros"><input id="busca-cliente" placeholder="Buscar cliente" value="${esc(renderClientes.busca || "")}"><button type="button" class="primario" id="novo-cliente">Novo cliente</button></div></div>
    <section class="cartao"><table class="tabela"><thead><tr><th>Cliente</th><th>Cidade</th><th>Telefone</th><th class="numero">Orçamentos</th><th class="numero">Fechados</th><th class="numero">Peso comprado</th><th class="numero">Total comprado</th><th>Última compra</th></tr></thead>
      <tbody>${lista.map(({ c, r }) => `<tr class="clicavel" data-cliente="${c.id}"><td>${esc(c.nome)}<div class="nota">${{ CONSTRUTORA: "Construtora", SERRALHERIA: "Serralheria", PESSOA: "Pessoa física" }[c.tipo] || ""}</div></td>
        <td>${esc(c.cidade)}</td><td class="sem-quebra">${formatarTelefone(c.telefone)}</td><td class="numero">${r.orcamentos}</td><td class="numero">${r.fechados}</td>
        <td class="numero">${formatarPeso(r.kg)}</td><td class="numero">${formatarMoeda(r.comprado)}</td><td>${formatarData(r.ultimaCompra)}</td></tr>`).join("") || '<tr><td colspan="8" class="vazio">Nenhum cliente.</td></tr>'}</tbody></table></section>`;
  $("busca-cliente").oninput = (e) => { renderClientes.busca = e.target.value; clearTimeout(renderClientes.t); renderClientes.t = setTimeout(() => { renderizar(); $("busca-cliente").focus(); $("busca-cliente").setSelectionRange(99, 99); }, 300); };
  $("novo-cliente").onclick = () => janelaCliente();
  el.querySelectorAll("[data-cliente]").forEach((tr) => { tr.onclick = () => fichaCliente(cliente(Number(tr.dataset.cliente))); });
}

function fichaCliente(c) {
  const r = resumoCliente(dados, c.id);
  const lista = dados.orcamentos.filter((o) => o.clienteId === c.id).sort((a, b) => b.data.localeCompare(a.data));
  abrirJanela(c.nome, `<div class="ficha"><dl><dt>Telefone</dt><dd>${formatarTelefone(c.telefone)}</dd><dt>CPF/CNPJ</dt><dd>${formatarDocumento(c.documento) || "-"}</dd>
    <dt>Cidade</dt><dd>${esc(c.cidade)}</dd><dt>Compras</dt><dd>${r.fechados} de ${r.orcamentos} orçamentos · ${formatarPeso(r.kg)} · ${formatarMoeda(r.comprado)}</dd></dl>
    <h3>Orçamentos</h3><table class="tabela"><tbody>${lista.map((o) => `<tr class="clicavel" data-abrir="${o.id}"><td>${o.numero}</td><td>${formatarData(o.data)}</td><td class="numero">${formatarMoeda(totalizar(o, dados.catalogo).total)}</td><td>${seloStatus(o)}</td></tr>`).join("") || '<tr><td class="vazio">Nenhum orçamento.</td></tr>'}</tbody></table></div>`,
  [{ texto: "Fechar" }, { texto: "Editar", acao: () => { setTimeout(() => janelaCliente(c)); return true; } },
    { texto: "Novo orçamento", classe: "primario", acao: () => { rascunho = { ...novoRascunho(), clienteId: c.id, cidade: c.cidade }; location.hash = "novo"; return true; } }]);
  document.querySelectorAll("[data-abrir]").forEach((tr) => { tr.onclick = () => janelaOrcamento(dados.orcamentos.find((o) => o.id === Number(tr.dataset.abrir))); });
}

function janelaCliente(c, aoSalvar) {
  abrirJanela(c ? "Editar cliente" : "Novo cliente", `<div class="campos">
    <label class="inteiro">Nome ou razão social <input id="cl-nome" maxlength="80" value="${esc(c?.nome || "")}"></label>
    <label>CPF ou CNPJ (opcional) <input id="cl-doc" maxlength="18" value="${esc(formatarDocumento(c?.documento || ""))}"></label>
    <label>Tipo <select id="cl-tipo"><option value="CONSTRUTORA">Construtora</option><option value="SERRALHERIA">Serralheria</option><option value="PESSOA">Pessoa física</option></select></label>
    <label>Telefone (WhatsApp) <input id="cl-tel" maxlength="16" value="${esc(c ? formatarTelefone(c.telefone) : "")}" placeholder="(98) 99999-9999"></label>
    <label>Contato <input id="cl-contato" maxlength="40" value="${esc(c?.contato || "")}"></label>
    <label class="inteiro">Cidade de entrega <select id="cl-cidade">${Object.keys(CIDADES).map((x) => `<option ${x === (c?.cidade || "São Luís") ? "selected" : ""}>${x}</option>`).join("")}</select></label></div>`,
  [{ texto: "Cancelar" }, { texto: "Salvar", classe: "primario", acao: () => {
    const novo = { id: c?.id, nome: $("cl-nome").value.trim(), documento: somenteDigitos($("cl-doc").value), tipo: $("cl-tipo").value, telefone: normalizarTelefone($("cl-tel").value),
      contato: $("cl-contato").value.trim(), cidade: $("cl-cidade").value };
    const erros = validarCliente(novo, dados.clientes);
    if (erros.length) return erroJanela(erros.join(" "));
    let salvo;
    if (c) { Object.assign(c, novo, { exemplo: false }); salvo = c; } else { salvo = { ...novo, id: proximoId(dados.clientes) }; dados.clientes.push(salvo); }
    aoSalvar?.(salvo);
    salvar(); avisar("Cliente salvo."); renderizar();
    return true;
  } }]);
  if (c) $("cl-tipo").value = c.tipo;
}

// ---------- Tabela de preços (gerente) ----------

function renderPrecos(el) {
  const historico = [...dados.historicoPrecos].reverse().slice(0, 30);
  el.innerHTML = `
    <div class="cabecalho-secao"><div><h1>Tabela de preços</h1><p class="subtitulo">Preço por quilo de cada família. Orçamentos já feitos mantêm o preço do dia em que foram montados.</p></div>
      <button type="button" class="primario" id="reajuste">Aplicar reajuste</button></div>
    <section class="cartao"><table class="tabela"><thead><tr><th>Família</th><th class="numero">Preço por kg</th><th class="numero">Produtos</th><th>Último reajuste</th></tr></thead>
      <tbody>${Object.entries(FAMILIAS).map(([k, f]) => {
        const ult = [...dados.historicoPrecos].reverse().find((h) => h.familia === k);
        return `<tr><td>${f.nome}</td><td class="numero"><strong>${formatarMoeda(dados.precos[k])}</strong></td><td class="numero">${dados.catalogo.filter((p) => p.familia === k).length}</td>
          <td>${ult ? `${formatarData(ult.data)} · ${ult.percentual > 0 ? "+" : ""}${pct(ult.percentual)} (${formatarMoeda(ult.de)} → ${formatarMoeda(ult.para)})` : "-"}</td></tr>`;
      }).join("")}</tbody></table></section>
    <section class="cartao"><h2>Histórico de reajustes</h2><table class="tabela"><thead><tr><th>Data</th><th>Família</th><th class="numero">De</th><th class="numero">Para</th><th class="numero">Reajuste</th><th>Por</th></tr></thead>
      <tbody>${historico.map((h) => `<tr><td>${formatarData(h.data)}</td><td>${FAMILIAS[h.familia].nome}</td><td class="numero">${formatarMoeda(h.de)}</td><td class="numero">${formatarMoeda(h.para)}</td>
        <td class="numero">${h.percentual > 0 ? "+" : ""}${pct(h.percentual)}</td><td>${esc(h.usuario)}</td></tr>`).join("")}</tbody></table></section>`;
  $("reajuste").onclick = () => abrirJanela("Aplicar reajuste", `<div class="campos"><label class="inteiro">Reajuste (%) — use negativo para reduzir <input type="number" id="rj-pct" step="0.5" value="3"></label></div>
    <p class="nota" style="margin:12px 0 6px">Famílias</p><div class="lista-marcar">${Object.entries(FAMILIAS).map(([k, f]) => `<label><input type="checkbox" value="${k}" checked> ${f.nome}</label>`).join("")}</div>`,
  [{ texto: "Cancelar" }, { texto: "Aplicar", classe: "primario", acao: () => {
    const familias = [...document.querySelectorAll(".lista-marcar input:checked")].map((i) => i.value);
    try { reajustar(dados.precos, familias, Number($("rj-pct").value), hoje(), dados.gerente.nome, dados.historicoPrecos); } catch (err) { return erroJanela(err.message); }
    salvar(); avisar("Tabela reajustada. Os próximos orçamentos já usam os novos preços."); renderizar();
    return true;
  } }]);
}

// ---------- Calculadora ----------

const FORMATOS = {
  redonda: { nome: "Barra redonda / vergalhão", campos: [["d", "Diâmetro (mm)"]], familia: "BARRA_REDONDA" },
  quadrada: { nome: "Barra quadrada", campos: [["a", "Lado (mm)"]], familia: "BARRA_QUADRADA" },
  chata: { nome: "Barra chata", campos: [["largura", "Largura (mm)"], ["espessura", "Espessura (mm)"]], familia: "BARRA_CHATA" },
  cantoneira: { nome: "Cantoneira de abas iguais", campos: [["aba", "Aba (mm)"], ["espessura", "Espessura (mm)"]], familia: "CANTONEIRA" },
  tuboRedondo: { nome: "Tubo redondo", campos: [["d", "Diâmetro externo (mm)"], ["espessura", "Parede (mm)"]], familia: "TUBO_REDONDO" },
  tuboRetangular: { nome: "Tubo quadrado ou retangular", campos: [["a", "Lado A (mm)"], ["b", "Lado B (mm)"], ["espessura", "Parede (mm)"]], familia: "TUBO_RETANGULAR" },
  chapa: { nome: "Chapa", campos: [["espessura", "Espessura (mm)"], ["largura", "Largura (m)"], ["comprimento", "Comprimento (m)"]], familia: "CHAPA" },
};

function renderCalculadora(el) {
  const formato = renderCalculadora.formato || "redonda";
  const f = FORMATOS[formato];
  el.innerHTML = `
    <div class="cabecalho-secao"><div><h1>Calculadora de peso</h1><p class="subtitulo">Peso teórico pelo formato e pelas medidas, com densidade de 7.850 kg/m³. Útil no balcão e para peças fora do catálogo.</p></div></div>
    <div class="duas-colunas">
      <section class="cartao"><h2>Medidas</h2><div class="campos">
        <label class="inteiro">Formato <select id="cl-formato">${Object.entries(FORMATOS).map(([k, x]) => `<option value="${k}" ${k === formato ? "selected" : ""}>${x.nome}</option>`).join("")}</select></label>
        ${f.campos.map(([k, rotulo]) => `<label>${rotulo} <input type="number" class="medida" data-campo="${k}" step="0.01" min="0"></label>`).join("")}
        ${formato === "chapa" ? "" : '<label>Comprimento (m) <input type="number" id="cl-comp" step="0.01" min="0" value="6"></label>'}
        <label>Quantidade <input type="number" id="cl-qtd" min="1" step="1" value="1"></label></div></section>
      <section class="cartao resultado-calc"><h2>Resultado</h2><div id="cl-resultado"><p class="nota">Preencha as medidas.</p></div>
        <p class="nota formula">${{ redonda: "kg/m = π/4 × d² × 0,00785", quadrada: "kg/m = a² × 0,00785", chata: "kg/m = largura × espessura × 0,00785", cantoneira: "kg/m = (2 × aba − espessura) × espessura × 0,00785", tuboRedondo: "kg/m = π × (D − e) × e × 0,00785", tuboRetangular: "kg/m = (2 × (A + B) − 4e) × e × 0,00785 (sem o raio dos cantos)", chapa: "kg = espessura × 7,85 × largura × comprimento" }[formato]}</p></section>
    </div>`;
  const calcular = () => {
    const medidas = Object.fromEntries([...el.querySelectorAll(".medida")].map((i) => [i.dataset.campo, Number(i.value)]));
    const erro = validarMedidas(formato, medidas);
    const qtd = Math.max(1, Number($("cl-qtd").value) || 1);
    if (erro) { $("cl-resultado").innerHTML = `<p class="nota">${esc(erro)}</p>`; return; }
    const comp = formato === "chapa" ? 1 : Number($("cl-comp").value) || 0;
    const total = calcularPesoLivre(formato, medidas, comp, qtd);
    const porMetro = formato === "chapa" ? pesoChapaM2(medidas.espessura) : formulas[formato](medidas);
    const preco = dados.precos[f.familia];
    $("cl-resultado").innerHTML = `<div class="numero-grande">${formatarPeso(total)}</div>
      <dl class="totais"><dt>${formato === "chapa" ? "Peso por m²" : "Peso por metro"}</dt><dd>${num(porMetro, 3)} ${formato === "chapa" ? "kg/m²" : "kg/m"}</dd>
      <dt>Preço de tabela</dt><dd>${formatarMoeda(preco)}/kg <span class="nota">(${FAMILIAS[f.familia].nome.toLowerCase()})</span></dd><dt class="total">Valor estimado</dt><dd class="total">${formatarMoeda(total * preco)}</dd></dl>`;
  };
  $("cl-formato").onchange = (e) => { renderCalculadora.formato = e.target.value; renderizar(); };
  el.querySelectorAll(".medida, #cl-comp, #cl-qtd").forEach((i) => { i.oninput = calcular; });
}

// ---------- Backup ----------

function janelaDados() {
  abrirJanela("Dados do sistema", `<p>Os dados ficam salvos somente neste navegador.</p>
    <p class="nota">${dados.clientes.length} clientes · ${dados.orcamentos.length} orçamentos · ${dados.catalogo.length} produtos</p>`,
  [{ texto: "Fechar" }, { texto: "Baixar backup (JSON)", acao: () => { baixar(`backup-orcamentos-${hoje()}.json`, JSON.stringify(dados, null, 1), "application/json"); return false; } },
    { texto: "Restaurar demonstração", acao: () => { if (!confirm("Substituir todos os dados pelos de demonstração?")) return false; dados = criarDemonstracao(hoje()); rascunho = null; salvar(); renderizar(); avisar("Demonstração restaurada."); return true; } }]);
}

// ---------- Início ----------

$("usuario-atual").onchange = (e) => {
  const v = e.target.value;
  sessao = v === "G" ? { perfil: "GERENTE" } : { perfil: "VENDEDOR", vendedorId: Number(v.slice(1)) };
  sessionStorage.setItem("aco:usuario", JSON.stringify(sessao));
  location.hash = PERFIS[sessao.perfil].areas[0];
  renderizar();
};
$("botao-dados").onclick = janelaDados;
window.addEventListener("hashchange", renderizar);
renderizar();
