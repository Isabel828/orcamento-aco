## Orçamento de Aço

**Sistema web de orçamentos para distribuidora de aço: peso teórico calculado pelas medidas, preço por quilo, cortes, frete por cidade, desconto com aprovação do gerente, proposta em PDF e pelo WhatsApp, acompanhamento dos orçamentos enviados e painel de vendas**

`JavaScript (módulos ES)` · `HTML e CSS` · `SVG` · `node:test` · `GitHub Pages`

[Demonstração online](https://isabel828.github.io/orcamento-aco/) · [Cálculo do peso](#cálculo-do-peso) · [Regras de negócio](#regras-de-negócio) · [Testes](#testes-automatizados)

<img src="docs/novo_orcamento.png" alt="Montagem de um orçamento com vergalhão, perfil W e chapa" width="820">

*Montagem de um orçamento: o peso de cada item sai das medidas, o preço da tabela do dia, e o resumo mostra desconto, frete e preço médio por quilo.*

Na distribuidora de aço, o vendedor recebe o pedido por telefone ou WhatsApp ("80 barras de vergalhão de 10, seis vigas W 200 de 7,5 metros e três chapas de 6,3"), procura o peso em tabelas impressas, multiplica pelo preço do quilo numa planilha, soma frete e desconto e digita a proposta. É lento, cada vendedor calcula de um jeito e erros de peso viram prejuízo. Este sistema faz essa conta pelas medidas, guarda o preço do dia em cada orçamento, controla o desconto que cada um pode dar e mostra ao gerente por que os orçamentos são perdidos.

**Projeto autoral · Isabel Conceição Sousa**

> Projeto de portfólio inspirado em um pedido real publicado em uma plataforma de freelancers (assistente de orçamentos para uma consultora do setor de aço). Não foi entregue a nenhuma empresa. A distribuidora, os clientes e os números são fictícios.

**Para testar:** no canto inferior esquerdo, escolha "Usando como" um vendedor ou a gerente. O vendedor monta orçamentos e acompanha os seus; a gerente vê o painel, aprova descontos e reajusta a tabela.

### Sumário

- [Descrição do problema](#descrição-do-problema)
- [Como o projeto resolve](#como-o-projeto-resolve)
- [Tecnologias](#tecnologias)
- [Arquitetura](#arquitetura)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Instalação e execução](#instalação-e-execução)
- [Funcionalidades](#funcionalidades)
- [Cálculo do peso](#cálculo-do-peso)
- [Regras de negócio](#regras-de-negócio)
- [Modelo de dados](#modelo-de-dados)
- [Decisões de projeto](#decisões-de-projeto)
- [Problemas encontrados](#problemas-encontrados)
- [Testes automatizados](#testes-automatizados)
- [Limitações e próximos passos](#limitações-e-próximos-passos)
- [Segurança e privacidade](#segurança-e-privacidade)

### Descrição do problema

O aço é vendido por quilo, mas pedido por peça: barras de 6 ou 12 metros, chapas, vigas. Para orçar, o vendedor precisa converter cada peça em peso, aplicar o preço do quilo daquela família de produto, cobrar os cortes, calcular o frete até a obra e decidir o desconto. Na prática:

- o peso é consultado em tabelas diferentes e às vezes errado;
- o preço muda com frequência e orçamentos antigos são refeitos com o preço novo por engano;
- cada vendedor dá o desconto que quer;
- ninguém acompanha os orçamentos enviados, que vencem sem resposta;
- a gerência não sabe se perde vendas por preço, frete ou prazo.

### Como o projeto resolve

| Problema | Solução |
|---|---|
| Cálculo de peso manual | Peso teórico calculado pelas medidas de cada produto (densidade de 7.850 kg/m³), conferido com a NBR 7480 |
| Peça fora da medida comercial | Comprimento livre até o tamanho da barra, com sugestão de cortes e preço por corte |
| Preço que muda | Tabela por família com reajuste em lote e histórico; cada orçamento guarda o preço do dia em que foi feito |
| Frete calculado no olho | Frete pela distância da cidade, viagens pela capacidade do caminhão e frete grátis em São Luís acima de 1 t |
| Desconto sem controle | Vendedor dá até 5%; de 5% a 10% vai para aprovação do gerente; acima de 10% é bloqueado |
| Proposta digitada à mão | Proposta pronta para imprimir ou salvar em PDF e mensagem pronta para o WhatsApp |
| Orçamento esquecido | Lista de acompanhamento: enviados sem resposta há 2 dias ou que vencem até amanhã |
| Não saber por que perde | Motivo obrigatório ao marcar como perdido e gráfico de motivos no painel |

### Tecnologias

| Camada | Tecnologia | Uso |
|---|---|---|
| Interface | HTML, CSS e JavaScript (módulos ES) | Telas e formulários, sem bibliotecas externas |
| Gráficos | SVG gerado pelo código | Peso vendido por mês |
| Proposta | CSS de impressão (`@media print`) | Proposta em A4, que o navegador salva em PDF |
| Dados | `localStorage` | Persistência local e backup em JSON |
| Mensagens | Links `wa.me` | WhatsApp com a proposta pronta |
| Qualidade | `node:test` e GitHub Actions | Testes a cada envio |
| Publicação | GitHub Pages | Demonstração online |

### Arquitetura

<img src="docs/arquitetura.png" alt="Arquitetura do sistema" width="820">

### Estrutura de pastas

```
orcamento-aco/
├── index.html                 # Estrutura das telas
├── src/
│   ├── app.js                 # Telas, formulários, proposta e armazenamento
│   ├── aco.js                 # Catálogo e cálculo do peso teórico
│   ├── orcamento.js           # Preço, cortes, frete, desconto, situação e indicadores
│   ├── demonstracao.js        # Distribuidora fictícia com seis meses de orçamentos
│   └── estilo.css             # Inclui o layout de impressão da proposta
├── testes/
│   ├── aco.test.mjs           # Fórmulas, NBR 7480, catálogo e calculadora
│   └── orcamento.test.mjs     # Regras de venda e dados de demonstração
├── docs/                      # Imagens do README
└── .github/workflows/ci.yml   # Integração contínua
```

### Instalação e execução

Não há dependências para instalar.

```
git clone https://github.com/Isabel828/orcamento-aco.git
cd orcamento-aco
python -m http.server 8000 --bind 127.0.0.1
```

Abra `http://127.0.0.1:8000`. Os testes rodam com Node.js 20 ou superior:

```
npm test
```

### Funcionalidades

| Área | Vendedor | Gerente | O que faz |
|---|:---:|:---:|---|
| Novo orçamento | ✓ | ✓ | Cliente, cidade ou retirada, itens por família e produto, prévia do peso e do valor, cortes sugeridos, desconto com alçada, frete e prazo |
| Orçamentos | ✓ | ✓ | Lista com busca e filtro por situação; detalhe com proposta, WhatsApp, fechado, perdido (com motivo) e duplicar com preços de hoje |
| Acompanhamento | ✓ | ✓ | Enviados sem resposta há 2 dias ou vencendo; mensagem de retorno e registro do que o cliente disse |
| Clientes | ✓ | ✓ | Cadastro com validação de CPF/CNPJ e telefone; total comprado, peso comprado e última compra |
| Calculadora de peso | ✓ | ✓ | Peso de qualquer barra, tubo, cantoneira ou chapa pelas medidas, com a fórmula usada |
| Painel | | ✓ | Vendas fechadas, peso vendido, conversão, ticket médio, preço médio por kg, peso por mês, motivos de perda, peso por família, vendedores e leitura do período |
| Aprovações | | ✓ | Descontos acima de 5%: aprovar ou reduzir para 5% |
| Tabela de preços | | ✓ | Preço por kg de cada família, reajuste em lote e histórico |

<img src="docs/painel.png" alt="Painel da gerente com vendas, conversão e motivos de perda" width="820">

*Painel da gerente: vendas fechadas, toneladas por mês, por que os orçamentos são perdidos e desempenho de cada vendedor.*

<table>
  <tr>
    <td><img src="docs/proposta.png" alt="Proposta comercial pronta para imprimir ou salvar em PDF" width="400"></td>
    <td><img src="docs/whatsapp_proposta.png" alt="Simulação da mensagem da proposta no layout do WhatsApp" width="400"></td>
  </tr>
  <tr>
    <td align="center">Proposta para imprimir ou salvar em PDF</td>
    <td align="center">Mensagem da proposta no WhatsApp (simulação com o texto que o sistema gera)</td>
  </tr>
</table>

<img src="docs/acompanhamento.png" alt="Orçamentos enviados que precisam de retorno" width="820">

*Acompanhamento: orçamentos enviados sem resposta ou perto de vencer.*

<table>
  <tr>
    <td><img src="docs/aprovacoes.png" alt="Descontos aguardando aprovação do gerente" width="400"></td>
    <td><img src="docs/precos.png" alt="Tabela de preços por família com último reajuste" width="400"></td>
  </tr>
  <tr>
    <td align="center">Aprovação de desconto</td>
    <td align="center">Tabela de preços e reajuste</td>
  </tr>
</table>

<img src="docs/calculadora.png" alt="Calculadora de peso de uma cantoneira" width="820">

*Calculadora: peso de 20 cantoneiras de 2" x 1/4" com a fórmula usada.*

### Cálculo do peso

O peso teórico vem da área da seção multiplicada pela densidade do aço carbono (7.850 kg/m³). Com as medidas em milímetros, cada mm² de seção pesa 0,00785 kg por metro.

| Produto | Peso por metro (medidas em mm) |
|---|---|
| Barra redonda e vergalhão | π/4 × d² × 0,00785 |
| Barra quadrada | a² × 0,00785 |
| Barra chata | largura × espessura × 0,00785 |
| Cantoneira de abas iguais | (2 × aba − espessura) × espessura × 0,00785 |
| Tubo redondo | π × (D − e) × e × 0,00785 |
| Tubo quadrado e retangular | (2 × (A + B) − 4e) × e × 0,00785, sem o raio dos cantos |
| Perfil W | massa do próprio nome do perfil (W 200 x 15,0 = 15 kg/m) |
| Chapa | espessura × 7,85 kg/m² × largura × comprimento |

**Conferência com a norma:** para o vergalhão, a fórmula fica a menos de 0,5% da massa nominal da NBR 7480 em todas as bitolas do catálogo (por exemplo, 10 mm: 0,6165 kg/m calculado contra 0,617 kg/m da norma). Um teste automático faz essa comparação.

| Bitola | NBR 7480 (kg/m) | Calculado (kg/m) |
|---|---:|---:|
| 6,3 mm | 0,245 | 0,2447 |
| 8 mm | 0,395 | 0,3946 |
| 10 mm | 0,617 | 0,6165 |
| 12,5 mm | 0,963 | 0,9633 |
| 16 mm | 1,578 | 1,5783 |
| 20 mm | 2,466 | 2,4662 |
| 25 mm | 3,853 | 3,8534 |

### Regras de negócio

| Regra | Implementação |
|---|---|
| Peso do item | Barra: kg/m × comprimento × quantidade. Chapa: kg/m² × largura × comprimento × quantidade |
| Comprimento | De 0,01 m até o tamanho da barra comercial (6 ou 12 m); chapa até 3 × 12 m |
| Cortes | Peça menor que a barra comercial sugere um corte por peça; R$ 4,50 por corte |
| Preço do item | Peso × preço do kg da família no dia em que o item entrou no orçamento |
| Desconto | Só sobre o material (corte e frete não têm desconto). Até 5%: vendedor. De 5% a 10%: aprovação do gerente. Acima de 10%: bloqueado |
| Frete | Por viagem: R$ 60 de saída + R$ 3,20 por km rodado (ida e volta), mínimo de R$ 80; viagens = peso ÷ 14 t, arredondado para cima; grátis em São Luís acima de 1 t; retirada sem frete |
| Prazo | Até 40 km: 1 dia útil; até 300 km: 2 a 3 dias úteis; acima: 4 a 6 dias úteis |
| Validade | 5 dias, porque o preço do aço muda com frequência |
| Acompanhamento | Enviado sem novo contato há 2 dias ou mais, ou vencendo até amanhã |
| Perda | Exige motivo: preço, prazo, frete, concorrente, obra adiada ou sem resposta |
| Reajuste | Entre −30% e 30%, por família, com histórico; não altera orçamentos já feitos |
| Duplicar | A cópia usa os preços de hoje, não os do orçamento antigo |
| Conversão | Fechados ÷ (fechados + perdidos); orçamentos ainda abertos não entram |
| Cliente | CPF ou CNPJ opcional, mas, se informado, com dígitos verificadores válidos e sem repetir; telefone com DDD |

### Modelo de dados

| Entidade | Campos principais |
|---|---|
| Produto | família, descrição, medidas, kg/m (ou kg/m² para chapa), comprimento da barra |
| Cliente | nome ou razão social, tipo, CPF/CNPJ, telefone, contato, cidade |
| Orçamento | número, data, cliente, vendedor, cidade ou retirada, itens, desconto, situação, aprovado por, enviado em, fechado em, motivo da perda, contatos |
| Item | produto, quantidade, comprimento, largura (chapa), cortes, preço do kg no dia |
| Tabela de preços | preço do kg por família e histórico de reajustes (data, família, de, para, %, quem aplicou) |

### Decisões de projeto

| Decisão | Motivo |
|---|---|
| Peso pela fórmula, não por tabela digitada | Funciona para qualquer medida, inclusive fora do catálogo; a tabela da norma serve para conferir |
| Preço guardado em cada item | Um reajuste não pode mudar um orçamento já enviado ao cliente |
| Desconto só no material | É o que a empresa controla; corte e frete são custo |
| Alçada de desconto | Prática comum em distribuidoras; evita que o desconto vire padrão |
| Motivo de perda obrigatório | Sem ele, o painel não diz se o problema é preço, frete ou prazo |
| Faixa colorida no topo com os quadros sobre ela | Padrão visual de painéis administrativos conhecidos (como o Argon Dashboard): tira o aspecto de tela branca e destaca os números principais |
| Proposta pelo CSS de impressão | Gera PDF em qualquer navegador sem biblioteca extra |
| Troca de usuário sem senha na demonstração | O foco deste projeto é o cálculo e a venda; o login com senha e perfis está no projeto [Gestão do Consultório](https://github.com/Isabel828/gestao-consultorio) |
| Dados de demonstração reprodutíveis | Mesma semente, mesmos números, para testes e prints |

### Problemas encontrados

- **Arredondamento do peso:** a fórmula dá 0,6165 kg/m para o vergalhão de 10 mm, mas as tabelas comerciais usam 0,617. O catálogo guarda o peso com três casas, como nas tabelas, e os testes foram ajustados para o valor arredondado (80 barras de 12 m = 592,3 kg).
- **Tubos quadrados:** a fórmula simples ignora o raio dos cantos e fica até 3% acima das tabelas dos fabricantes. A diferença está documentada na calculadora e no README.
- **Frete gratuito escrito duas vezes:** a mensagem saía "Frete: Frete grátis...". O texto passou a ser "Grátis (São Luís, acima de 1 t)".
- **Plural:** "80 barra(s)" foi trocado por "80 barras" e "1 barra".

### Testes automatizados

| Conjunto | Comando | Resultado |
|---|---|---|
| Catálogo e peso | `node --test testes/aco.test.mjs` | 5 testes, 5 aprovados |
| Regras de venda | `node --test testes/orcamento.test.mjs` | 10 testes, 10 aprovados |

Os testes conferem a fórmula do vergalhão com a NBR 7480, as fórmulas de cada formato, o peso de barras, perfis e chapas, o catálogo, a calculadora e a validação de medidas; os dígitos de CPF e CNPJ (gerados no próprio teste, sem documentos reais), o cadastro de cliente, o preço guardado no item, os cortes sugeridos, o frete (grátis, mínimo, viagens, retirada), o prazo, a alçada de desconto, os totais, o reajuste sem alterar orçamentos antigos, a validade, o acompanhamento, a mensagem do WhatsApp e a coerência dos dados de demonstração.

### Limitações e próximos passos

**Limitações**

- Dados no navegador de um único computador.
- Sem controle de estoque: o sistema não sabe se o material está disponível.
- Peso teórico: o peso real pode variar dentro da tolerância de cada norma.
- Impostos (ICMS, IPI) não são calculados separadamente.

**Próximos passos**

- Servidor com banco de dados e login.
- Integração com o estoque e reserva do material ao fechar.
- Plano de corte: aproveitar barras de 12 m para várias peças menores e reduzir sobras.
- Envio automático da proposta pela API oficial do WhatsApp.

### Segurança e privacidade

- A versão de demonstração usa apenas clientes fictícios e não envia dados para nenhum servidor.
- CPF e CNPJ são opcionais; quando informados, ficam apenas no navegador.
- Em produção: servidor com controle de acesso por perfil, conexão criptografada e backup.

### Autora

Isabel Conceição Sousa · Engenharia da Computação (UFMA) · Especialização em Ciência de Dados e IA
[LinkedIn](https://www.linkedin.com/in/isabel-sousa-49b588197) · [GitHub](https://github.com/Isabel828)

### Licença

Distribuído sob a licença MIT. Veja o arquivo [LICENSE](LICENSE).
