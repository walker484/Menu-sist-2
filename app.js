
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";

import {
  getFirestore,
  collection,
  addDoc,
  onSnapshot,
  serverTimestamp,
  doc,
  updateDoc,
  deleteDoc
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

import * as pdfjsLib from "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs";

pdfjsLib.GlobalWorkerOptions.workerSrc =
"https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs";

const firebaseConfig = {
  apiKey: "AIzaSyDsZUHfZ7EBatnMwwR4FKgPWLjZybIm9KI",
  authDomain: "walker-midia.firebaseapp.com",
  databaseURL: "https://walker-midia-default-rtdb.firebaseio.com",
  projectId: "walker-midia",
  storageBucket: "walker-midia.firebasestorage.app",
  messagingSenderId: "223143706690",
  appId: "1:223143706690:web:3c9e81a0d21173a59caddb"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const tabela = collection(db, "comprovantes_pix");

const $ = id => document.getElementById(id);

const fotoInput = $("foto");
const preview = $("preview");
const pdfPreview = $("pdfPreview");
const textoExtraido = $("textoExtraido");
const nomeArquivo = $("nomeArquivo");
const dataInput = $("dataComprovante");
const valorInput = $("valor");
const descricaoInput = $("descricao");
const descricaoOutraInput = $("descricaoOutra");
const tipoInput = $("tipo");
const participacaoInput = $("participacaoEsposa");
const salvar = $("salvar");
const mensagem = $("mensagem");

let arquivoBase64 = null;
let tipoArquivo = null;
let urlPDF = null;
let textoPDF = "";

let registrosAtuais = [];
let selecionados = new Set();
let modoSelecao = false;
let registroEditando = null;

const SENHA_ALTERACAO = "100";

// DESCRIÇÕES

const opcoesDescricao = $("opcoesDescricao");

opcoesDescricao.querySelectorAll(".opcao-descricao").forEach(botao => {
  botao.addEventListener("click", () => {
    opcoesDescricao.querySelectorAll(".opcao-descricao")
      .forEach(item => item.classList.remove("selecionada"));

    botao.classList.add("selecionada");

    const valor = botao.dataset.valor;

    if (valor === "__outras__") {
      descricaoInput.value = "";
      descricaoOutraInput.style.display = "block";
      descricaoOutraInput.focus();
    } else {
      descricaoInput.value = valor;
      descricaoOutraInput.value = "";
      descricaoOutraInput.style.display = "none";
    }
  });
});

function obterDescricaoNova() {
  const selecionada = opcoesDescricao.querySelector(
    ".opcao-descricao.selecionada"
  );

  if (!selecionada) return "";

  if (selecionada.dataset.valor === "__outras__") {
    return descricaoOutraInput.value.trim();
  }

  return selecionada.dataset.valor;
}

function limparDescricaoNova() {
  descricaoInput.value = "";
  descricaoOutraInput.value = "";
  descricaoOutraInput.style.display = "none";

  opcoesDescricao.querySelectorAll(".opcao-descricao")
    .forEach(item => item.classList.remove("selecionada"));
}

function prepararDescricaoEdicao(descricao) {
  const select = $("editarDescricao");
  const campoOutra = $("editarDescricaoOutra");

  const existe = [...select.options].some(
    opcao => opcao.value === descricao
  );

  if (existe) {
    select.value = descricao;
    campoOutra.value = "";
    campoOutra.style.display = "none";
  } else {
    select.value = "__outras__";
    campoOutra.value = descricao || "";
    campoOutra.style.display = "block";
  }
}

$("editarDescricao").addEventListener("change", () => {
  const campoOutra = $("editarDescricaoOutra");

  if ($("editarDescricao").value === "__outras__") {
    campoOutra.style.display = "block";
    campoOutra.focus();
  } else {
    campoOutra.value = "";
    campoOutra.style.display = "none";
  }
});

function obterDescricaoEdicao() {
  const valor = $("editarDescricao").value;

  if (valor === "__outras__") {
    return $("editarDescricaoOutra").value.trim();
  }

  return valor;
}

// FUNÇÕES GERAIS

function moeda(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

function numeroSeguro(valor) {
  return Number(valor || 0);
}

// PARTICIPAÇÃO

function montarParticipacao(valorTotal, participacaoEsposa) {
  const total = numeroSeguro(valorTotal);
  const esposa = numeroSeguro(participacaoEsposa);
  const voce = Math.max(0, total - esposa);

  const area = document.createElement("div");
  area.className = "participacao";

  if (voce > 0) {
    const itemVoce = document.createElement("span");
    itemVoce.className = "voce";
    itemVoce.textContent = "🟢 Você " + moeda(voce);
    area.appendChild(itemVoce);
  }

  if (esposa > 0) {
    const itemEsposa = document.createElement("span");
    itemEsposa.className = "esposa";
    itemEsposa.textContent = "🟡 Esposa " + moeda(esposa);
    area.appendChild(itemEsposa);
  }

  return area;
}

function atualizarPrevia(valorId, esposaId, destinoId) {
  const valor = numeroSeguro($(valorId).value);
  const esposa = numeroSeguro($(esposaId).value);
  const destino = $(destinoId);

  destino.innerHTML = "";

  if (valor <= 0 || esposa < 0 || esposa > valor) return;

  destino.appendChild(montarParticipacao(valor, esposa));
}

valorInput.addEventListener("input", () => {
  atualizarPrevia("valor", "participacaoEsposa", "previaParticipacao");
});

participacaoInput.addEventListener("input", () => {
  atualizarPrevia("valor", "participacaoEsposa", "previaParticipacao");
});

$("editarValor").addEventListener("input", () => {
  atualizarPrevia("editarValor", "editarParticipacaoEsposa", "previaEdicaoParticipacao");
});

$("editarParticipacaoEsposa").addEventListener("input", () => {
  atualizarPrevia("editarValor", "editarParticipacaoEsposa", "previaEdicaoParticipacao");
});

// ARQUIVOS

function limparArquivo() {
  arquivoBase64 = null;
  tipoArquivo = null;
  textoPDF = "";

  preview.src = "";
  preview.style.display = "none";

  pdfPreview.src = "";
  pdfPreview.style.display = "none";

  textoExtraido.value = "";
  textoExtraido.style.display = "none";

  nomeArquivo.textContent = "";

  if (urlPDF) {
    URL.revokeObjectURL(urlPDF);
    urlPDF = null;
  }
}

function lerBase64(arquivo) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(leitor.result);
    leitor.onerror = () => reject(new Error("Falha ao ler arquivo"));
    leitor.readAsDataURL(arquivo);
  });
}

async function reduzirFoto(arquivo) {
  const imagem = new Image();
  const url = URL.createObjectURL(arquivo);

  try {
    await new Promise((resolve, reject) => {
      imagem.onload = resolve;
      imagem.onerror = reject;
      imagem.src = url;
    });

    const canvas = document.createElement("canvas");

    const escala = Math.min(
      1,
      1400 / Math.max(imagem.width, imagem.height)
    );

    canvas.width = Math.round(imagem.width * escala);
    canvas.height = Math.round(imagem.height * escala);

    canvas.getContext("2d").drawImage(
      imagem, 0, 0, canvas.width, canvas.height
    );

    let qualidade = 0.75;
    let blob;

    do {
      blob = await new Promise(resolve =>
        canvas.toBlob(resolve, "image/jpeg", qualidade)
      );

      if (!blob) throw new Error("Falha ao comprimir imagem");

      qualidade -= 0.10;

    } while (blob.size > 600 * 1024 && qualidade >= 0.35);

    if (blob.size > 600 * 1024) {
      throw new Error("Imagem muito grande");
    }

    return await lerBase64(blob);

  } finally {
    URL.revokeObjectURL(url);
  }
}

async function lerTextoPDF(arquivo) {
  const buffer = await arquivo.arrayBuffer();

  const pdf = await pdfjsLib.getDocument({
    data: new Uint8Array(buffer)
  }).promise;

  let texto = "";

  for (let numero = 1; numero <= pdf.numPages; numero++) {
    const pagina = await pdf.getPage(numero);
    const conteudo = await pagina.getTextContent();
    texto += conteudo.items.map(item => item.str).join(" ") + "\n";
  }

  return texto.trim();
}

fotoInput.addEventListener("change", async () => {
  const arquivo = fotoInput.files[0];
  if (!arquivo) return;

  limparArquivo();

  const ehPDF =
    arquivo.type === "application/pdf" ||
    arquivo.name.toLowerCase().endsWith(".pdf");

  if (!ehPDF && !arquivo.type.startsWith("image/")) {
    mensagem.textContent = "Escolha uma foto ou PDF.";
    return;
  }

  if (arquivo.size > 600 * 1024) {
    mensagem.textContent = "Arquivo acima de 600 KB.";
    fotoInput.value = "";
    return;
  }

  salvar.disabled = true;
  nomeArquivo.textContent = "Arquivo: " + arquivo.name;

  try {
    if (ehPDF) {
      tipoArquivo = "pdf";
      urlPDF = URL.createObjectURL(arquivo);
      pdfPreview.src = urlPDF;
      pdfPreview.style.display = "block";

      arquivoBase64 = await lerBase64(arquivo);
      mensagem.textContent = "PDF aberto. Lendo texto...";

      try {
        textoPDF = await lerTextoPDF(arquivo);
        textoExtraido.value = textoPDF;
        textoExtraido.style.display = "block";

        mensagem.textContent = textoPDF
          ? "PDF aberto e texto extraído."
          : "PDF aberto. Este arquivo precisa de OCR.";

      } catch (erro) {
        console.error(erro);
        mensagem.textContent = "PDF aberto, mas não foi possível extrair texto.";
      }

    } else {
      tipoArquivo = "imagem";
      arquivoBase64 = await reduzirFoto(arquivo);
      preview.src = arquivoBase64;
      preview.style.display = "block";
      mensagem.textContent = "Foto selecionada com sucesso.";
    }

  } catch (erro) {
    limparArquivo();
    mensagem.textContent = "Erro: " + erro.message;

  } finally {
    salvar.disabled = false;
  }
});

// SALVAR NOVO LANÇAMENTO

salvar.addEventListener("click", async () => {
  const valor = numeroSeguro(valorInput.value);
  const descricao = obterDescricaoNova();
  const dataEscolhida = dataInput.value;
  const tipo = tipoInput.value;
  const participacaoEsposa = numeroSeguro(participacaoInput.value);

  if (!arquivoBase64) {
    mensagem.textContent = "Primeiro escolha uma foto ou PDF.";
    return;
  }

  if (!dataEscolhida || valor <= 0 || !descricao || !tipo) {
    mensagem.textContent =
      "Preencha data, valor, descrição e tipo corretamente.";
    return;
  }

  if (participacaoEsposa < 0 || participacaoEsposa > valor) {
    mensagem.textContent =
      "A participação da esposa não pode ser maior que o valor total.";
    return;
  }

  const [ano, mes, dia] = dataEscolhida.split("-");
  const data = `${dia}/${mes}/${ano}`;

  salvar.disabled = true;
  mensagem.textContent = "Salvando no Firebase...";

  try {
    const registro = {
      valor,
      descricao,
      data,
      tipo,
      participacaoEsposa,
      participacaoInformada: true,
      criadoEm: serverTimestamp()
    };

    if (tipoArquivo === "imagem") {
      registro.fotoBase64 = arquivoBase64;
    }

    if (tipoArquivo === "pdf") {
      registro.pdfBase64 = arquivoBase64;
      registro.tipoArquivo = "pdf";
      registro.textoPDF = textoPDF;
    }

    await addDoc(tabela, registro);

    mensagem.textContent = "Salvo com sucesso!";

    limparArquivo();
    fotoInput.value = "";
    dataInput.value = "";
    valorInput.value = "";
    limparDescricaoNova();
    tipoInput.value = "";
    participacaoInput.value = "";
    $("previaParticipacao").innerHTML = "";

  } catch (erro) {
    console.error(erro);
    mensagem.textContent = "Erro ao salvar: " + erro.message;

  } finally {
    salvar.disabled = false;
  }
});

// DATA E MESES

function converterData(data, criadoEm) {
  if (data) {
    const partes = data.split("/");

    if (partes.length === 3) {
      const dia = Number(partes[0]);
      const mes = Number(partes[1]);
      const ano = Number(partes[2]);

      const resultado = new Date(ano, mes - 1, dia);

      if (
        resultado.getFullYear() === ano &&
        resultado.getMonth() === mes - 1 &&
        resultado.getDate() === dia
      ) {
        return resultado;
      }
    }
  }

  return criadoEm?.toDate?.() || null;
}

function chaveMes(data) {
  if (!data) return "0000-00";

  return data.getFullYear() + "-" +
    String(data.getMonth() + 1).padStart(2, "0");
}

function nomeMes(chave) {
  if (chave === "0000-00") return "Data não identificada";

  const [ano, mes] = chave.split("-").map(Number);

  return new Date(ano, mes - 1, 1).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric"
  });
}

function dataParaInput(data, criadoEm) {
  const dataObj = converterData(data, criadoEm);
  if (!dataObj) return "";

  return [
    dataObj.getFullYear(),
    String(dataObj.getMonth() + 1).padStart(2, "0"),
    String(dataObj.getDate()).padStart(2, "0")
  ].join("-");
}

// SELEÇÃO

function ativarSelecao(idInicial) {
  modoSelecao = true;
  $("acoesSelecao").style.display = "flex";

  if (idInicial && !selecionados.has(idInicial)) {
    selecionados.add(idInicial);
  }

  montarHistorico();
  atualizarTotalSelecionado();
}

function sairSelecao() {
  modoSelecao = false;
  selecionados.clear();
  $("acoesSelecao").style.display = "none";
  montarHistorico();
  atualizarTotalSelecionado();
}

$("sairSelecao").addEventListener("click", sairSelecao);

function atualizarTotalSelecionado() {
  let soma = 0;
  let quantidade = 0;

  registrosAtuais.forEach(registro => {
    if (selecionados.has(registro.id)) {
      soma += numeroSeguro(registro.dados.valor);
      quantidade++;
    }
  });

  $("totalSelecionado").textContent = moeda(soma);

  $("quantidadeSelecionada").textContent =
    quantidade + (quantidade === 1
      ? " comprovante selecionado"
      : " comprovantes selecionados");
}

// ABRIR DOCUMENTOS

function abrirPDF(base64) {
  try {
    const partes = base64.split(",");
    const dados = atob(partes[1]);
    const bytes = new Uint8Array(dados.length);

    for (let i = 0; i < dados.length; i++) {
      bytes[i] = dados.charCodeAt(i);
    }

    const blob = new Blob([bytes], {type:"application/pdf"});
    const url = URL.createObjectURL(blob);
    const janela = window.open(url, "_blank");

    if (!janela) {
      mensagem.textContent = "Permita abrir novas janelas para visualizar o PDF.";
    }

    setTimeout(() => URL.revokeObjectURL(url), 60000);

  } catch (erro) {
    mensagem.textContent = "Não foi possível abrir o PDF.";
  }
}

function abrirDocumentoEdicao(dados) {
  $("imagemEdicao").style.display = "none";
  $("pdfEdicao").style.display = "none";
  $("arquivoEdicaoInfo").textContent = "";

  if (dados.fotoBase64) {
    $("imagemEdicao").src = dados.fotoBase64;
    $("imagemEdicao").style.display = "block";
    $("arquivoEdicaoInfo").textContent = "Foto original do comprovante";

  } else if (dados.pdfBase64) {
    $("pdfEdicao").src = dados.pdfBase64;
    $("pdfEdicao").style.display = "block";
    $("arquivoEdicaoInfo").textContent = "PDF original do comprovante";

  } else {
    $("arquivoEdicaoInfo").textContent = "Este registro não possui arquivo.";
  }
}

// ALTERAR COMPROVANTE

$("alterarSelecionado").addEventListener("click", () => {
  if (selecionados.size === 0) {
    alert("Selecione um comprovante.");
    return;
  }

  if (selecionados.size > 1) {
    alert("Para alterar, selecione somente um documento.");
    return;
  }

  const senha = prompt("Digite a senha para alterar o documento:");
  if (senha === null) return;

  if (senha !== SENHA_ALTERACAO) {
    alert("Senha incorreta.");
    return;
  }

  const id = [...selecionados][0];
  const registro = registrosAtuais.find(item => item.id === id);

  if (!registro) {
    alert("Documento não encontrado.");
    return;
  }

  registroEditando = registro;
  const dados = registro.dados;

  $("editarData").value = dataParaInput(dados.data, dados.criadoEm);
  $("editarValor").value = dados.valor || "";
  prepararDescricaoEdicao(dados.descricao || "");
  $("editarTipo").value = dados.tipo || "";

  $("editarParticipacaoEsposa").value =
    dados.participacaoInformada === true
      ? numeroSeguro(dados.participacaoEsposa)
      : "";

  atualizarPrevia(
    "editarValor",
    "editarParticipacaoEsposa",
    "previaEdicaoParticipacao"
  );

  abrirDocumentoEdicao(dados);
  $("mensagemEdicao").textContent = "";
  $("painelEdicao").style.display = "block";

  $("painelEdicao").scrollIntoView({
    behavior:"smooth",
    block:"start"
  });
});

// EXCLUIR LANÇAMENTO

$("excluirSelecionado").addEventListener("click", async () => {
  if (selecionados.size === 0) {
    alert("Selecione um lançamento.");
    return;
  }

  if (selecionados.size > 1) {
    alert("Selecione somente um lançamento por vez.");
    return;
  }

  const senha = prompt("Digite a senha para excluir:");
  if (senha === null) return;

  if (senha !== SENHA_ALTERACAO) {
    alert("Senha incorreta. Nada foi excluído.");
    return;
  }

  const confirmar = confirm(
    "Deseja excluir definitivamente este lançamento?"
  );

  if (!confirmar) return;

  const id = [...selecionados][0];
  const botao = $("excluirSelecionado");
  botao.disabled = true;

  try {
    await deleteDoc(doc(db, "comprovantes_pix", id));

    registroEditando = null;
    $("painelEdicao").style.display = "none";
    sairSelecao();

    alert("Lançamento excluído com sucesso.");

  } catch (erro) {
    console.error(erro);
    alert("Erro ao excluir: " + erro.message);

  } finally {
    botao.disabled = false;
  }
});

// SALVAR ALTERAÇÃO

$("salvarEdicao").addEventListener("click", async () => {
  if (!registroEditando) return;

  const dataEscolhida = $("editarData").value;
  const valor = numeroSeguro($("editarValor").value);
  const descricao = obterDescricaoEdicao();
  const tipo = $("editarTipo").value;
  const participacaoEsposa = numeroSeguro(
    $("editarParticipacaoEsposa").value
  );

  if (!dataEscolhida || valor <= 0 || !descricao || !tipo) {
    $("mensagemEdicao").textContent =
      "Preencha data, valor, descrição e tipo corretamente.";
    return;
  }

  if (participacaoEsposa < 0 || participacaoEsposa > valor) {
    $("mensagemEdicao").textContent =
      "A participação da esposa não pode ser maior que o valor total.";
    return;
  }

  const [ano, mes, dia] = dataEscolhida.split("-");
  const data = `${dia}/${mes}/${ano}`;

  const botao = $("salvarEdicao");
  botao.disabled = true;
  $("mensagemEdicao").textContent = "Atualizando Firebase...";

  try {
    const referencia = doc(db, "comprovantes_pix", registroEditando.id);

    await updateDoc(referencia, {
      data,
      valor,
      descricao,
      tipo,
      participacaoEsposa,
      participacaoInformada: true
    });

    $("mensagemEdicao").textContent = "Alteração salva com sucesso!";
    registroEditando = null;
    $("painelEdicao").style.display = "none";
    sairSelecao();

    mensagem.textContent =
      "Documento atualizado. Os totais foram recalculados.";

  } catch (erro) {
    console.error(erro);
    $("mensagemEdicao").textContent = "Erro ao alterar: " + erro.message;

  } finally {
    botao.disabled = false;
  }
});

$("cancelarEdicao").addEventListener("click", () => {
  registroEditando = null;
  $("painelEdicao").style.display = "none";
});

// ARQUIVO NA LISTA

function criarArquivo(dados) {
  if (dados.fotoBase64) {
    const imagem = document.createElement("img");
    imagem.src = dados.fotoBase64;
    imagem.className = "foto";
    imagem.alt = "Comprovante";

    imagem.addEventListener("click", event => {
      event.stopPropagation();
      if (modoSelecao) return;

      $("fotoGrande").src = dados.fotoBase64;
      $("modal").style.display = "flex";
    });

    return imagem;
  }

  if (dados.pdfBase64) {
    const botao = document.createElement("button");
    botao.textContent = "ABRIR PDF";
    botao.className = "abrir-arquivo";

    botao.addEventListener("click", event => {
      event.stopPropagation();
      if (!modoSelecao) abrirPDF(dados.pdfBase64);
    });

    return botao;
  }

  const texto = document.createElement("span");
  texto.textContent = "Sem arquivo";
  return texto;
}

// LISTA POR MÊS

function montarHistorico() {
  const elemento = $("meses");
  elemento.innerHTML = "";

  if (registrosAtuais.length === 0) {
    elemento.textContent = "Nenhum comprovante registrado.";
    return;
  }

  const grupos = new Map();

  registrosAtuais.forEach(registro => {
    if (!grupos.has(registro.chaveMes)) {
      grupos.set(registro.chaveMes, []);
    }
    grupos.get(registro.chaveMes).push(registro);
  });

  const chaves = [...grupos.keys()].sort((a,b) => b.localeCompare(a));

  chaves.forEach(chave => {
    const registros = grupos.get(chave);

    registros.sort((a,b) => {
      const dataA = a.dataObj?.getTime() || 0;
      const dataB = b.dataObj?.getTime() || 0;
      return dataB - dataA;
    });

    let totalMes = 0;

    const cartao = document.createElement("div");
    cartao.className = "mes";

    const titulo = document.createElement("h3");
    titulo.textContent = nomeMes(chave);
    cartao.appendChild(titulo);

    const containerTabela = document.createElement("div");
    containerTabela.className = "tabela";

    const tabelaMes = document.createElement("table");
    const cabecalho = document.createElement("thead");
    const trCabecalho = document.createElement("tr");

    const colunas = modoSelecao
      ? ["Selecionar","Data","Descrição","Tipo","Valor","Participação","Comprovante"]
      : ["Data","Descrição","Tipo","Valor","Participação","Comprovante"];

    colunas.forEach(nome => {
      const th = document.createElement("th");
      th.textContent = nome;
      trCabecalho.appendChild(th);
    });

    cabecalho.appendChild(trCabecalho);
    tabelaMes.appendChild(cabecalho);

    const corpo = document.createElement("tbody");

    registros.forEach(registro => {
      const dados = registro.dados;
      const linha = document.createElement("tr");

      totalMes += numeroSeguro(dados.valor);

      if (dados.tipo === "entrada") linha.classList.add("linha-entrada");
      if (dados.tipo === "saida") linha.classList.add("linha-saida");

      if (modoSelecao && selecionados.has(registro.id)) {
        linha.classList.add("linha-selecionada");
      }

      if (modoSelecao) {
        const tdSelecao = document.createElement("td");
        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.className = "selecao";
        checkbox.checked = selecionados.has(registro.id);

        checkbox.addEventListener("change", () => {
          if (checkbox.checked) {
            selecionados.add(registro.id);
          } else {
            selecionados.delete(registro.id);
          }

          montarHistorico();
          atualizarTotalSelecionado();
        });

        tdSelecao.appendChild(checkbox);
        linha.appendChild(tdSelecao);
      }

      const tdData = document.createElement("td");
      tdData.textContent = dados.data || "";

      const tdDescricao = document.createElement("td");
      tdDescricao.textContent = dados.descricao || "Sem descrição";

      const tdTipo = document.createElement("td");

      if (dados.tipo === "entrada") {
        tdTipo.textContent = "Entrada";
        tdTipo.className = "tipo-entrada";
      } else if (dados.tipo === "saida") {
        tdTipo.textContent = "Saída";
        tdTipo.className = "tipo-saida";
      } else {
        tdTipo.textContent = "Não informado";
      }

      const tdValor = document.createElement("td");
      tdValor.textContent = moeda(dados.valor);

      const tdParticipacao = document.createElement("td");

      if (dados.participacaoInformada === true) {
        tdParticipacao.appendChild(
          montarParticipacao(dados.valor, dados.participacaoEsposa)
        );
      } else {
        const semInfo = document.createElement("span");
        semInfo.className = "nao-informada";
        semInfo.textContent = "Não informada";
        tdParticipacao.appendChild(semInfo);
      }

      const tdArquivo = document.createElement("td");
      tdArquivo.appendChild(criarArquivo(dados));

      linha.append(
        tdData,
        tdDescricao,
        tdTipo,
        tdValor,
        tdParticipacao,
        tdArquivo
      );

      linha.style.cursor = "pointer";

      linha.addEventListener("click", event => {
        if (event.target.closest("button, img, input")) return;

        if (!modoSelecao) {
          ativarSelecao(registro.id);
          return;
        }

        if (selecionados.has(registro.id)) {
          selecionados.delete(registro.id);
        } else {
          selecionados.add(registro.id);
        }

        montarHistorico();
        atualizarTotalSelecionado();
      });

      corpo.appendChild(linha);
    });

    tabelaMes.appendChild(corpo);
    containerTabela.appendChild(tabelaMes);
    cartao.appendChild(containerTabela);

    const resumo = document.createElement("div");
    resumo.className = "mes-total";

    const quantidade = document.createElement("span");
    quantidade.textContent =
      registros.length +
      (registros.length === 1
        ? " lançamento neste mês"
        : " lançamentos neste mês");

    const valor = document.createElement("strong");
    valor.textContent = moeda(totalMes);

    resumo.append(quantidade, valor);
    cartao.appendChild(resumo);
    elemento.appendChild(cartao);
  });
}

// ATUALIZAÇÃO EM TEMPO REAL DO FIREBASE

onSnapshot(tabela, snapshot => {
  let totalGeral = 0;
  registrosAtuais = [];

  snapshot.forEach(documento => {
    const dados = documento.data();

    const dataObj = converterData(
      dados.data,
      dados.criadoEm
    );

    registrosAtuais.push({
      id: documento.id,
      dados,
      dataObj,
      chaveMes: chaveMes(dataObj)
    });

    totalGeral += numeroSeguro(dados.valor);
  });

  const idsExistentes = new Set(
    registrosAtuais.map(registro => registro.id)
  );

  for (const id of selecionados) {
    if (!idsExistentes.has(id)) selecionados.delete(id);
  }

  $("total").textContent = moeda(totalGeral);
  montarHistorico();
  atualizarTotalSelecionado();

}, erro => {
  console.error(erro);
  mensagem.textContent = "Erro ao carregar histórico: " + erro.message;
});
