// Dados fictícios de uma distribuidora: clientes, vendedores, orçamentos de seis meses
// e um reajuste da tabela no meio do período. Mesma semente, mesmos números.

import { montarCatalogo } from "./aco.js";
import { CIDADES, MOTIVOS_PERDA, PRECOS_PADRAO, REGRAS, cortesSugeridos, montarItem, somarDias } from "./orcamento.js";

const CLIENTES = [
  ["Construtora Horizonte Norte", "CONSTRUTORA", "São Luís", "Rogério"], ["Serralharia Ponta d'Areia", "SERRALHERIA", "São Luís", "Marcos"],
  ["Estruturas Metálicas Ribamar", "SERRALHERIA", "São José de Ribamar", "Júlio"], ["Construtora Litoral MA", "CONSTRUTORA", "São Luís", "Patrícia"],
  ["Galpões Itaqui Montagens", "CONSTRUTORA", "São Luís", "Fernando"], ["Serralharia do Cohatrac", "SERRALHERIA", "São Luís", "Antônio"],
  ["Portões e Grades Lumiar", "SERRALHERIA", "Paço do Lumiar", "Cleber"], ["Edifica Engenharia", "CONSTRUTORA", "São Luís", "Larissa"],
  ["Metalúrgica Rosário", "SERRALHERIA", "Rosário", "Sérgio"], ["Construtora Bacabal Obras", "CONSTRUTORA", "Bacabal", "Ednaldo"],
  ["Serralharia Raposa Mar", "SERRALHERIA", "Raposa", "Geraldo"], ["Imperatriz Estruturas", "CONSTRUTORA", "Imperatriz", "Vanessa"],
  ["Coberturas Santa Inês", "SERRALHERIA", "Santa Inês", "Raimundo"], ["Construtora Lençóis", "CONSTRUTORA", "Barreirinhas", "Tatiane"],
  ["Ferragens Itapecuru", "SERRALHERIA", "Itapecuru-Mirim", "José Carlos"], ["Obras e Reformas Turu", "CONSTRUTORA", "São Luís", "Diego"],
  ["Mezaninos Bacabeira", "SERRALHERIA", "Bacabeira", "Wellington"], ["Construtora Santa Rita", "CONSTRUTORA", "Santa Rita", "Silvana"],
  ["Francisco Almeida", "PESSOA", "São Luís", "Francisco"], ["Luciana Ferreira", "PESSOA", "São José de Ribamar", "Luciana"],
  ["Roberto Nascimento", "PESSOA", "Paço do Lumiar", "Roberto"], ["Aline Martins", "PESSOA", "São Luís", "Aline"],
  ["Jorge Pereira", "PESSOA", "Raposa", "Jorge"], ["Cristiane Lopes", "PESSOA", "São Luís", "Cristiane"],
];

const PREFERENCIAS = {
  CONSTRUTORA: [["VERGALHAO", 5], ["PERFIL_W", 2], ["CHAPA", 1], ["CANTONEIRA", 1]],
  SERRALHERIA: [["TUBO_QUADRADO", 3], ["TUBO_RETANGULAR", 2], ["CANTONEIRA", 2], ["BARRA_CHATA", 2], ["TUBO_REDONDO", 1], ["CHAPA", 1], ["BARRA_QUADRADA", 1]],
  PESSOA: [["VERGALHAO", 3], ["TUBO_QUADRADO", 2], ["CANTONEIRA", 1], ["BARRA_CHATA", 1]],
};

export const EMPRESA = { nome: "Aço Modelo Distribuidora", cidade: "São Luís - MA", telefone: "(98) 3000-0000" };

export function criarDemonstracao(hoje, semente = 21) {
  let s = semente;
  const aleatorio = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const escolher = (lista) => lista[Math.floor(aleatorio() * lista.length)];
  const sortearPeso = (pares) => {
    const total = pares.reduce((t, [, p]) => t + p, 0);
    let r = aleatorio() * total;
    for (const [v, p] of pares) { if ((r -= p) < 0) return v; }
    return pares[0][0];
  };
  const catalogo = montarCatalogo();
  const vendedores = [{ id: 1, nome: "Carlos Lima" }, { id: 2, nome: "Renata Souza" }, { id: 3, nome: "Paulo Mendes" }];
  const clientes = CLIENTES.map(([nome, tipo, cidade, contato], i) => ({
    id: i + 1, nome, tipo, cidade, contato, documento: "", exemplo: true,
    telefone: `98${tipo === "PESSOA" ? 9 : 9}${String(10000000 + ((i * 7919 + 1234) % 89999999)).slice(0, 8)}`,
  }));

  // Tabela de preços: houve reajuste de 4% há 70 dias; antes disso os preços eram menores
  const dataReajuste = somarDias(hoje, -70);
  const precosAtuais = { ...PRECOS_PADRAO };
  const precosAntigos = Object.fromEntries(Object.entries(PRECOS_PADRAO).map(([f, p]) => [f, Math.round((p / 1.04) * 100) / 100]));
  const historicoPrecos = Object.keys(PRECOS_PADRAO).map((f) => ({ data: dataReajuste, familia: f, de: precosAntigos[f], para: precosAtuais[f], percentual: 4, usuario: "Márcia Alves" }));

  const orcamentos = [];
  const inicio = somarDias(hoje, -175);
  for (let i = 0; i < 160; i++) {
    const data = somarDias(inicio, Math.floor((i / 160) * 176 + aleatorio() * 3));
    if (data > hoje) continue;
    const cliente = escolher(clientes);
    const precos = data >= dataReajuste ? precosAtuais : precosAntigos;
    const itens = [];
    const nItens = cliente.tipo === "PESSOA" ? 1 + Math.floor(aleatorio() * 2) : 2 + Math.floor(aleatorio() * 3);
    for (let k = 0; k < nItens; k++) {
      const familia = sortearPeso(PREFERENCIAS[cliente.tipo]);
      const opcoes = catalogo.filter((p) => p.familia === familia && !itens.some((x) => x.produtoId === p.id));
      if (!opcoes.length) continue;
      const produto = escolher(opcoes);
      const escala = cliente.tipo === "CONSTRUTORA" ? 3 : cliente.tipo === "SERRALHERIA" ? 1.5 : 0.5;
      const base = produto.familia === "CHAPA" ? 2 + aleatorio() * 6 : produto.familia === "PERFIL_W" ? 2 + aleatorio() * 8 : 5 + aleatorio() * 40;
      const quantidade = Math.max(1, Math.round(base * escala));
      const comprimento = produto.familia !== "CHAPA" && aleatorio() < 0.15 ? Math.round(produto.comprimento * (0.4 + aleatorio() * 0.4) * 10) / 10 : produto.comprimento;
      const item = montarItem(produto, { quantidade, comprimento }, precos);
      item.cortes = cortesSugeridos(produto, item);
      itens.push(item);
    }
    if (!itens.length) continue;
    const descontoBase = cliente.tipo === "CONSTRUTORA" ? sortearPeso([[0, 2], [3, 3], [5, 3], [7, 2], [8, 1]]) : sortearPeso([[0, 5], [2, 2], [3, 2], [5, 1]]);
    const retirada = cliente.tipo === "PESSOA" && aleatorio() < 0.35;
    const o = {
      id: orcamentos.length + 1, numero: `${data.slice(0, 4)}-${String(orcamentos.length + 1).padStart(4, "0")}`,
      data, clienteId: cliente.id, vendedorId: escolher(vendedores).id, cidade: cliente.cidade, retirada,
      itens, desconto: descontoBase, status: "ENVIADO", enviadoEm: data, contatos: [], observacao: "",
    };
    if (descontoBase > REGRAS.descontoVendedor) o.aprovadoPor = "Márcia Alves";
    const idade = Math.round((Date.parse(hoje) - Date.parse(data)) / 86400000);
    const chanceFechar = 0.5 + descontoBase * 0.02 + (cliente.tipo === "CONSTRUTORA" ? 0.05 : 0);
    if (idade > REGRAS.validadeDias) {
      if (aleatorio() < chanceFechar) {
        o.status = "APROVADO";
        o.fechadoEm = somarDias(data, Math.floor(aleatorio() * 4));
      } else {
        o.status = "PERDIDO";
        o.motivoPerda = sortearPeso([[MOTIVOS_PERDA[0], 35], [MOTIVOS_PERDA[1], 12], [MOTIVOS_PERDA[2], 13], [MOTIVOS_PERDA[3], 20], [MOTIVOS_PERDA[4], 10], [MOTIVOS_PERDA[5], 10]]);
        o.perdidoEm = somarDias(data, 2 + Math.floor(aleatorio() * 4));
      }
      if (aleatorio() < 0.6) o.contatos.push({ data: somarDias(data, 2), nota: "Liguei para saber se recebeu a proposta." });
    } else if (descontoBase > REGRAS.descontoVendedor && idade <= 1) {
      o.status = "AGUARDANDO_APROVACAO";
      delete o.aprovadoPor;
      delete o.enviadoEm;
    } else if (idade >= 2 && aleatorio() < 0.2) {
      o.status = "APROVADO";
      o.fechadoEm = somarDias(data, 1 + Math.floor(aleatorio() * Math.min(3, idade - 1)));
    }
    orcamentos.push(o);
  }
  return {
    empresa: EMPRESA.nome, catalogo, vendedores, gerente: { nome: "Márcia Alves" }, clientes, orcamentos,
    precos: precosAtuais, historicoPrecos, cidades: Object.keys(CIDADES),
  };
}
