const dados = {
  despesa: {
    2023: { aprovado: 360.93262952, executado: 317.88852263, naoExecPct: 11.93 },
    2024: { aprovado: 444.38540253, executado: 355.53107225, naoExecPct: 19.99 },
    2025: { aprovado: 580.29559411, executado: 408.13137008, naoExecPct: 29.67 },
    2026: { aprovado: 608.72021148, executado: 47.81899264, naoExecPctAtual: 92.14 }
  },
  investimento: {
    2023: { aprovado: 91.28920770, executado: 34.53084300, naoExecPct: 62.17 },
    2024: { aprovado: 99.51441015, executado: 67.90825500, naoExecPct: 31.76 },
    2025: { aprovado: 96.30265409, executado: 31.51406600, naoExecPct: 67.28 },
    2026: { aprovado: 54.46216632, executado: 16.19551797, naoExecPctAtual: 70.26 }
  }
};

const mesesRotulos = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];

let chartExecucao;
let chartWaterfall;
let chartCenarios2026;
let chartTrend2026;
let chartMensal;
let chartCenario2026;

function fmtMi(valor){
  return `R$ ${valor.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })} mi`;
}

function fmtPct(valor){
  return `${valor.toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  })}%`;
}

function fmtMiSemPrefixo(valor){
  return `${valor.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })} mi`;
}

function getHistorico(tipo){
  return [2023, 2024, 2025].map(ano => ({
    ano,
    ...dados[tipo][ano]
  }));
}

function calcularMediaExecucao(tipo){
  const hist = getHistorico(tipo);
  const taxas = hist.map(item => (item.executado / item.aprovado) * 100);
  return taxas.reduce((a, b) => a + b, 0) / taxas.length;
}

function calcularMediaNaoExecucao(tipo){
  const hist = getHistorico(tipo);
  const taxas = hist.map(item => item.naoExecPct);
  return taxas.reduce((a, b) => a + b, 0) / taxas.length;
}

function regressaoLinear(x, y, xPrev){
  const n = x.length;
  const sumX = x.reduce((a,b) => a + b, 0);
  const sumY = y.reduce((a,b) => a + b, 0);
  const sumXY = x.reduce((acc, xi, i) => acc + (xi * y[i]), 0);
  const sumX2 = x.reduce((acc, xi) => acc + (xi * xi), 0);

  const denominador = (n * sumX2) - (sumX * sumX);
  const m = denominador !== 0 ? (((n * sumXY) - (sumX * sumY)) / denominador) : 0;
  const b = (sumY - (m * sumX)) / n;
  const yPrev = (m * xPrev) + b;

  return { m, b, yPrev };
}

function calcularRisco(naoExecPct){
  if (naoExecPct < 20) {
    return {
      label: "Baixo",
      classe: "low",
      texto: "Execução sob controle, com baixa probabilidade de saldo relevante."
    };
  }
  if (naoExecPct < 35) {
    return {
      label: "Moderado",
      classe: "medium",
      texto: "Acompanhamento recomendado para evitar ampliação do saldo não executado."
    };
  }
  if (naoExecPct < 50) {
    return {
      label: "Alto",
      classe: "high",
      texto: "Risco elevado de não execução, recomendando atuação gerencial no curto prazo."
    };
  }
  return {
    label: "Crítico",
    classe: "critical",
    texto: "Tendência forte de saldo relevante ao final do exercício, exigindo revisão e priorização."
  };
}

function gerarSerieMensal(execAtual, mesAtual){
  const acumulado = [];
  const runRate = mesAtual > 0 ? execAtual / mesAtual : 0;

  for (let i = 1; i <= 12; i++){
    acumulado.push(runRate * i);
  }

  return { acumulado, runRate };
}

const waterfallConnectorPlugin = {
  id: "waterfallConnector",
  afterDatasetsDraw(chart){
    const { ctx } = chart;
    const meta = chart.getDatasetMeta(0);
    if (!meta || !meta.data || meta.data.length < 3) return;

    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);

    for (let i = 0; i < meta.data.length - 1; i++){
      const current = meta.data[i];
      const next = meta.data[i + 1];
      const y = current.y;
      ctx.beginPath();
      ctx.moveTo(current.x, y);
      ctx.lineTo(next.x, y);
      ctx.stroke();
    }

    ctx.restore();
  }
};

Chart.register(waterfallConnectorPlugin);

function baseChartOptions(){
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: "#dbe5ff",
          font: { size: 12 }
        }
      },
      tooltip: {
        backgroundColor: "rgba(11,16,32,0.95)",
        titleColor: "#fff",
        bodyColor: "#dbe5ff",
        borderColor: "rgba(255,255,255,0.08)",
        borderWidth: 1
      }
    },
    scales: {
      x: {
        ticks: { color: "#9da9c8" },
        grid: { color: "rgba(255,255,255,0.05)" }
      },
      y: {
        ticks: { color: "#9da9c8" },
        grid: { color: "rgba(255,255,255,0.05)" }
      }
    }
  };
}

function atualizarHistorico(){
  const tipo = document.getElementById("tipoFiltro").value;
  const ano = document.getElementById("anoFiltro").value;

  const historico = getHistorico(tipo);
  const registros = ano === "todos"
    ? historico
    : historico.filter(item => String(item.ano) === ano);

  const aprovado = registros.reduce((acc, item) => acc + item.aprovado, 0);
  const executado = registros.reduce((acc, item) => acc + item.executado, 0);
  const naoExecutado = aprovado - executado;
  const percNaoExec = aprovado > 0 ? (naoExecutado / aprovado) * 100 : 0;

  document.getElementById("aprovadoTotal").textContent = fmtMi(aprovado);
  document.getElementById("executadoTotal").textContent = fmtMi(executado);
  document.getElementById("naoExecutado").textContent = fmtMi(naoExecutado);
  document.getElementById("percNaoExec").textContent = fmtPct(percNaoExec);

  const labels = historico.map(item => String(item.ano));
  const aprovados = historico.map(item => item.aprovado);
  const executados = historico.map(item => item.executado);

  if (chartExecucao) chartExecucao.destroy();
  if (chartWaterfall) chartWaterfall.destroy();

  chartExecucao = new Chart(document.getElementById("chartExecucao"), {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Aprovado",
          data: aprovados,
          backgroundColor: "rgba(77,141,255,0.75)",
          borderRadius: 8
        },
        {
          label: "Executado",
          data: executados,
          backgroundColor: "rgba(87,214,195,0.75)",
          borderRadius: 8
        }
      ]
    },
    options: {
      ...baseChartOptions(),
      plugins: {
        ...baseChartOptions().plugins,
        tooltip: {
          ...baseChartOptions().plugins.tooltip,
          callbacks: {
            label: function(context){
              const datasetLabel = context.dataset.label;
              const valor = context.raw;
              const anoIndex = context.dataIndex;
              const aprovadoAno = aprovados[anoIndex];
              const executadoAno = executados[anoIndex];

              if (datasetLabel === "Aprovado") {
                return `${datasetLabel}: ${fmtMi(valor)} | 100,0% do aprovado`;
              }

              const percExec = aprovadoAno > 0 ? (executadoAno / aprovadoAno) * 100 : 0;
              const percNaoExec = 100 - percExec;

              return `${datasetLabel}: ${fmtMi(valor)} | ${fmtPct(percExec)} executado | ${fmtPct(percNaoExec)} não executado`;
            }
          }
        }
      }
    }
  });

  const anoWaterfall = ano === "todos" ? 2025 : Number(ano);
  const base = dados[tipo][anoWaterfall];
  const saldo = base.aprovado - base.executado;

  chartWaterfall = new Chart(document.getElementById("chartWaterfall"), {
    type: "bar",
    data: {
      labels: ["Aprovado", "Executado", "Não executado"],
      datasets: [{
        data: [base.aprovado, base.executado, saldo],
        backgroundColor: [
          "rgba(77,141,255,0.80)",
          "rgba(59,211,159,0.80)",
          "rgba(255,111,142,0.80)"
        ],
        borderRadius: 10
      }]
    },
    options: {
      ...baseChartOptions(),
      plugins: {
        ...baseChartOptions().plugins,
        legend: { display: false },
        tooltip: {
          ...baseChartOptions().plugins.tooltip,
          callbacks: {
            label: function(context){
              const valor = context.raw;
              const pct = base.aprovado > 0 ? (valor / base.aprovado) * 100 : 0;
              return `${context.label}: ${fmtMi(valor)} | ${fmtPct(pct)}`;
            }
          }
        }
      }
    }
  });
}

function atualizarAnalise2026(){
  const tipo = document.getElementById("tipoFiltro2026").value;
  const mesAtual = Number(document.getElementById("mesAtual").value);
  const inputExec = document.getElementById("execAtualInput");

  const aprovado2026 = dados[tipo][2026].aprovado;
  const executadoAtualDefault = dados[tipo][2026].executado;
  const executadoAtual = inputExec.value ? Number(inputExec.value) : executadoAtualDefault;

  const historico = getHistorico(tipo);
  const mediaExecucao = calcularMediaExecucao(tipo);
  const mediaNaoExecucao = calcularMediaNaoExecucao(tipo);

  const execMediaHistorica = aprovado2026 * (mediaExecucao / 100);
  const naoExecPelaMedia = aprovado2026 * (mediaNaoExecucao / 100);

  const x = [2023, 2024, 2025];
  const y = historico.map(item => item.executado);
  const reg = regressaoLinear(x, y, 2026);

  let previsaoRegressao = reg.yPrev;
  if (previsaoRegressao < 0) previsaoRegressao = 0;

  const simulacao = gerarSerieMensal(executadoAtual, mesAtual);
  const projecaoLinearBruta = simulacao.runRate * 12;
  const diferencaVsAprovado = projecaoLinearBruta - aprovado2026;

  let statusRitmo = "Dentro do aprovado";
  if (diferencaVsAprovado > 0) {
    statusRitmo = "Acima do aprovado";
  } else if (diferencaVsAprovado < 0) {
    statusRitmo = "Abaixo do aprovado";
  }

  const naoExecProjetado = aprovado2026 - previsaoRegressao;
  const naoExecPctProjetado = aprovado2026 > 0 ? (naoExecProjetado / aprovado2026) * 100 : 0;

  const diferencaTendencia = naoExecPctProjetado - mediaNaoExecucao;
  const risco = calcularRisco(naoExecPctProjetado);

  let leituraTendencia = "Estável";
  if (diferencaTendencia > 2) leituraTendencia = "Acima da média";
  if (diferencaTendencia < -2) leituraTendencia = "Abaixo da média";

  document.getElementById("mediaExecucao").textContent = fmtPct(mediaExecucao);
  document.getElementById("execucaoRegressao").textContent = fmtMi(previsaoRegressao);
  document.getElementById("naoExec2026").textContent = fmtMi(naoExecProjetado);
  document.getElementById("riscoExecucao").textContent = risco.label;
  document.getElementById("riscoTexto").textContent = risco.texto;

  document.getElementById("aprovado2026Card").textContent = fmtMi(aprovado2026);
  document.getElementById("executadoInformadoCard").textContent = fmtMi(executadoAtual);
  document.getElementById("runRateCard").textContent = fmtMi(simulacao.runRate);
  document.getElementById("projecaoLinearBrutaCard").textContent = fmtMi(projecaoLinearBruta);

  document.getElementById("diferencaAprovadoCard").textContent =
    diferencaVsAprovado >= 0
      ? `+ ${fmtMiSemPrefixo(diferencaVsAprovado)}`
      : `- ${fmtMiSemPrefixo(Math.abs(diferencaVsAprovado))}`;

  document.getElementById("statusRitmoCard").textContent = statusRitmo;
  document.getElementById("mediaNaoExecCard").textContent = fmtPct(mediaNaoExecucao);
  document.getElementById("naoExecMediaCard").textContent = fmtMi(naoExecPelaMedia);
  document.getElementById("tendencia2026Card").textContent =
    `${diferencaTendencia >= 0 ? "+" : ""}${fmtPct(diferencaTendencia)}`;
  document.getElementById("tendenciaTextoCard").textContent = leituraTendencia;

  document.getElementById("gaugeValue").textContent = risco.label;

  const gauge = document.querySelector(".gauge-ring");
  const gaugeMap = {
    low: "conic-gradient(#34d399 0deg 360deg)",
    medium: "conic-gradient(#34d399 0deg 120deg, #fbbf24 120deg 360deg)",
    high: "conic-gradient(#34d399 0deg 90deg, #fbbf24 90deg 180deg, #f97316 180deg 360deg)",
    critical: "conic-gradient(#34d399 0deg 80deg, #fbbf24 80deg 160deg, #f97316 160deg 240deg, #ef4444 240deg 360deg)"
  };
  gauge.style.background = gaugeMap[risco.classe];

  if (chartCenarios2026) chartCenarios2026.destroy();
  if (chartTrend2026) chartTrend2026.destroy();
  if (chartMensal) chartMensal.destroy();
  if (chartCenario2026) chartCenario2026.destroy();

  chartCenarios2026 = new Chart(document.getElementById("chartCenarios2026"), {
    type: "bar",
    data: {
      labels: ["Run rate", "Média histórica", "Regressão"],
      datasets: [
        {
          label: "Execução estimada",
          data: [projecaoLinearBruta, execMediaHistorica, previsaoRegressao],
          backgroundColor: [
            "rgba(247,201,75,0.82)",
            "rgba(87,214,195,0.82)",
            "rgba(138,120,255,0.82)"
          ],
          borderRadius: 10
        },
        {
          type: "line",
          label: "Aprovado 2026",
          data: [aprovado2026, aprovado2026, aprovado2026],
          borderColor: "#4d8dff",
          borderDash: [8, 6],
          pointRadius: 0,
          tension: 0
        }
      ]
    },
    options: {
      ...baseChartOptions(),
      plugins: {
        ...baseChartOptions().plugins,
        tooltip: {
          ...baseChartOptions().plugins.tooltip,
          callbacks: {
            label: function(context){
              const valor = context.raw;

              if (context.dataset.label === "Aprovado 2026") {
                return `Aprovado 2026: ${fmtMi(valor)}`;
              }

              const pct = aprovado2026 > 0 ? (valor / aprovado2026) * 100 : 0;
              let texto = `${context.dataset.label}: ${fmtMi(valor)} | ${fmtPct(pct)} do aprovado`;

              if (context.label === "Run rate") {
                if (diferencaVsAprovado > 0) {
                  texto += ` | Excede o aprovado em ${fmtMi(diferencaVsAprovado)}`;
                } else {
                  texto += ` | Abaixo do aprovado em ${fmtMi(Math.abs(diferencaVsAprovado))}`;
                }
              }

              return texto;
            }
          }
        }
      }
    }
  });

  chartTrend2026 = new Chart(document.getElementById("chartTrend2026"), {
    type: "bar",
    data: {
      labels: ["2023", "2024", "2025", "Média 23–25", "2026 proj."],
      datasets: [{
        label: "% não executado",
        data: [
          historico[0].naoExecPct,
          historico[1].naoExecPct,
          historico[2].naoExecPct,
          mediaNaoExecucao,
          naoExecPctProjetado
        ],
        backgroundColor: [
          "rgba(77,141,255,0.78)",
          "rgba(77,141,255,0.78)",
          "rgba(77,141,255,0.78)",
          "rgba(247,201,75,0.82)",
          "rgba(255,111,142,0.82)"
        ],
        borderRadius: 10
      }]
    },
    options: {
      ...baseChartOptions(),
      plugins: {
        ...baseChartOptions().plugins,
        legend: { display: false },
        tooltip: {
          ...baseChartOptions().plugins.tooltip,
          callbacks: {
            label: function(context){
              return `% não executado: ${fmtPct(context.raw)}`;
            }
          }
        }
      }
    }
  });

  chartMensal = new Chart(document.getElementById("chartMensal"), {
    type: "line",
    data: {
      labels: mesesRotulos,
      datasets: [
        {
          label: "Acumulado projetado",
          data: simulacao.acumulado,
          borderColor: "#57d6c3",
          backgroundColor: "rgba(87,214,195,0.14)",
          fill: true,
          tension: 0.28,
          pointRadius: 3
        }
      ]
    },
    options: baseChartOptions()
  });

  chartCenario2026 = new Chart(document.getElementById("chartCenario2026"), {
    type: "bar",
    data: {
      labels: ["Aprovado", "Executado atual", "Projeção linear bruta", "Regressão", "Não executado proj."],
      datasets: [{
        data: [aprovado2026, executadoAtual, projecaoLinearBruta, previsaoRegressao, naoExecProjetado],
        backgroundColor: [
          "rgba(77,141,255,0.80)",
          "rgba(87,214,195,0.80)",
          "rgba(247,201,75,0.80)",
          "rgba(138,120,255,0.80)",
          "rgba(255,111,142,0.80)"
        ],
        borderRadius: 10
      }]
    },
    options: {
      ...baseChartOptions(),
      plugins: {
        ...baseChartOptions().plugins,
        legend: { display: false },
        tooltip: {
          ...baseChartOptions().plugins.tooltip,
          callbacks: {
            label: function(context){
              const valor = context.raw;
              const pct = aprovado2026 > 0 ? (valor / aprovado2026) * 100 : 0;
              return `${context.label}: ${fmtMi(valor)} | ${fmtPct(pct)}`;
            }
          }
        }
      }
    }
  });

  const tipoNome = tipo === "despesa" ? "despesa" : "investimento";
  document.getElementById("insightsTexto").innerHTML = `
    <p><strong>1.</strong> Para <strong>${tipoNome}</strong>, a média histórica de execução entre 2023 e 2025 foi de <strong>${fmtPct(mediaExecucao)}</strong>, enquanto a média histórica de não execução foi de <strong>${fmtPct(mediaNaoExecucao)}</strong>.</p>
    <p><strong>2.</strong> Em 2026, os cenários estimados apontam execução de <strong>${fmtMi(projecaoLinearBruta)}</strong> pelo run rate, <strong>${fmtMi(execMediaHistorica)}</strong> pela média histórica e <strong>${fmtMi(previsaoRegressao)}</strong> pela regressão.</p>
    <p><strong>3.</strong> Mantido o ritmo atual, a projeção linear bruta ficaria <strong>${diferencaVsAprovado > 0 ? "acima" : diferencaVsAprovado < 0 ? "abaixo" : "em linha com"}</strong> o aprovado em <strong>${fmtMi(Math.abs(diferencaVsAprovado))}</strong>.</p>
    <p><strong>4.</strong> Pela média histórica de não execução, seria esperado um saldo aproximado de <strong>${fmtMi(naoExecPelaMedia)}</strong>. Já pela regressão, o saldo projetado é de <strong>${fmtMi(naoExecProjetado)}</strong>.</p>
    <p><strong>5.</strong> A projeção de não execução para 2026 está em <strong>${fmtPct(naoExecPctProjetado)}</strong>, contra uma média histórica de <strong>${fmtPct(mediaNaoExecucao)}</strong>, resultando em variação de <strong>${diferencaTendencia >= 0 ? "+" : ""}${fmtPct(diferencaTendencia)}</strong>.</p>
    <p><strong>6.</strong> A leitura da tendência foi classificada como <strong>${leituraTendencia}</strong>, indicando comportamento ${leituraTendencia === "Acima da média" ? "mais pressionado" : leituraTendencia === "Abaixo da média" ? "mais favorável" : "alinhado"} em relação ao histórico recente.</p>
    <p><strong>7.</strong> O risco calculado foi classificado como <strong>${risco.label}</strong>, indicando que ${risco.texto.toLowerCase()}</p>
  `;
}

function configurarTabs(){
  const botoes = document.querySelectorAll(".tab-btn");
  const secoes = document.querySelectorAll(".tab-content");

  botoes.forEach(btn => {
    btn.addEventListener("click", () => {
      botoes.forEach(b => b.classList.remove("active"));
      secoes.forEach(sec => sec.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.tab).classList.add("active");
    });
  });
}

function configurarAjuda(){
  const modal = document.getElementById("modalAjuda");
  const btnAjuda = document.getElementById("btnAjuda");
  const btnFechar = document.getElementById("fecharModalAjuda");

  btnAjuda.addEventListener("click", () => modal.classList.add("show"));
  btnFechar.addEventListener("click", () => modal.classList.remove("show"));
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.classList.remove("show");
  });
}

function exportarPDF(){
  const secaoAtiva = document.querySelector(".tab-content.active");
  const titulo = secaoAtiva.id === "historico"
    ? "painel_historico_orcamentario.pdf"
    : "analise_2026_orcamentaria.pdf";

  const opt = {
    margin: 8,
    filename: titulo,
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: "#081224"
    },
    jsPDF: { unit: "mm", format: "a4", orientation: "landscape" }
  };

  return html2pdf().set(opt).from(secaoAtiva).save();
}

function configurarExportacaoPDF(){
  const btnExportar = document.getElementById("btnExportar");

  btnExportar.addEventListener("click", async () => {
    try {
      btnExportar.disabled = true;
      btnExportar.textContent = "Gerando PDF...";
      await exportarPDF();
    } catch (erro) {
      alert("Não foi possível gerar o PDF automaticamente. Abra o dashboard em Chrome ou Edge e tente novamente.");
      console.error(erro);
    } finally {
      btnExportar.disabled = false;
      btnExportar.textContent = "Exportar PDF";
    }
  });
}

function configurarEventos(){
  document.getElementById("tipoFiltro").addEventListener("change", atualizarHistorico);
  document.getElementById("anoFiltro").addEventListener("change", atualizarHistorico);
  document.getElementById("tipoFiltro2026").addEventListener("change", atualizarAnalise2026);
  document.getElementById("mesAtual").addEventListener("change", atualizarAnalise2026);
  document.getElementById("btnSimular").addEventListener("click", atualizarAnalise2026);
}

function iniciar(){
  configurarTabs();
  configurarAjuda();
  configurarExportacaoPDF();
  configurarEventos();
  atualizarHistorico();
  atualizarAnalise2026();
}

document.addEventListener("DOMContentLoaded", iniciar);