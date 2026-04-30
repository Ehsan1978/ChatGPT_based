const STORAGE_KEY = "judgment_entries_v1";

const ui = {
  apiKey: document.getElementById("apiKey"),
  model: document.getElementById("model"),
  fileInput: document.getElementById("fileInput"),
  manualText: document.getElementById("manualText"),
  parseBtn: document.getElementById("parseBtn"),
  downloadBtn: document.getElementById("downloadBtn"),
  clearBtn: document.getElementById("clearBtn"),
  court: document.getElementById("court"),
  parties: document.getElementById("parties"),
  date: document.getElementById("date"),
  facts: document.getElementById("facts"),
  ratio: document.getElementById("ratio"),
  obiter: document.getElementById("obiter"),
  tableBody: document.querySelector("#entriesTable tbody"),
};

function getEntries() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
}

function saveEntries(entries) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function setResult(result) {
  ui.court.textContent = result.court || "N/A";
  ui.parties.textContent = result.parties || "N/A";
  ui.date.textContent = result.date_of_judgment || "N/A";
  ui.facts.textContent = result.summary_of_facts || "N/A";
  ui.ratio.textContent = result.ratio_decidendi || "N/A";
  ui.obiter.textContent = result.obiter_dicta || "N/A";
}

function renderTable() {
  const entries = getEntries();
  ui.tableBody.innerHTML = "";
  entries.forEach((e) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${e.serial}</td><td>${e.court}</td><td>${e.parties}</td><td>${e.date_of_judgment}</td><td>${e.summary_of_facts}</td><td>${e.ratio_decidendi}</td><td>${e.obiter_dicta}</td>`;
    ui.tableBody.appendChild(tr);
  });
}

async function readInputText() {
  if (ui.manualText.value.trim()) return ui.manualText.value.trim();
  const file = ui.fileInput.files[0];
  if (!file) return "";
  return await file.text();
}

async function parseJudgment(text, apiKey, model) {
  const prompt = `You are a legal parsing assistant. Extract JSON fields from the provided judgment text in English or Bengali.
Rules:
- Return strictly valid JSON only.
- Keys: court, parties, date_of_judgment, summary_of_facts, ratio_decidendi, obiter_dicta
- court must be one of: Appellate Division, High Court Division, N/A
- Any missing field => "N/A"
- summary_of_facts: 50-75 words max; ratio_decidendi and obiter_dicta: <=150 words each.
Judgment text:\n${text}`;

  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      input: prompt,
      max_output_tokens: 700,
      text: { format: { type: "json_object" } }
    }),
  });

  if (!res.ok) throw new Error(`OpenAI error: ${res.status}`);
  const data = await res.json();
  const content = data.output?.[0]?.content?.[0]?.text || "{}";
  return JSON.parse(content);
}

function addEntry(result) {
  const entries = getEntries();
  const entry = {
    serial: entries.length + 1,
    court: result.court || "N/A",
    parties: result.parties || "N/A",
    date_of_judgment: result.date_of_judgment || "N/A",
    summary_of_facts: result.summary_of_facts || "N/A",
    ratio_decidendi: result.ratio_decidendi || "N/A",
    obiter_dicta: result.obiter_dicta || "N/A",
  };
  entries.push(entry);
  saveEntries(entries);
  renderTable();
}

function downloadExcel() {
  const entries = getEntries();
  const ws = XLSX.utils.json_to_sheet(entries);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Judgments");
  XLSX.writeFile(wb, "judgment_extractions.xlsx");
}

ui.parseBtn.addEventListener("click", async () => {
  try {
    const apiKey = ui.apiKey.value.trim();
    const model = ui.model.value.trim() || "gpt-4.1-mini";
    const text = await readInputText();
    if (!apiKey) throw new Error("Please enter OpenAI API key.");
    if (!text) throw new Error("Please upload or paste judgment text.");

    ui.parseBtn.disabled = true;
    ui.parseBtn.textContent = "Parsing...";
    const result = await parseJudgment(text, apiKey, model);
    setResult(result);
    addEntry(result);
  } catch (err) {
    alert(err.message);
  } finally {
    ui.parseBtn.disabled = false;
    ui.parseBtn.textContent = "Parse & Save";
  }
});

ui.downloadBtn.addEventListener("click", downloadExcel);
ui.clearBtn.addEventListener("click", () => {
  if (!confirm("This will clear all saved entries. Continue?")) return;
  localStorage.removeItem(STORAGE_KEY);
  renderTable();
  setResult({});
});

renderTable();
