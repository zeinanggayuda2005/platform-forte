const session = requireRole("guru");
const $ = (selector) => document.querySelector(selector);
const LETTERS = ["A", "B", "C", "D"];
let currentReport = null;

async function call(action, params = {}) {
  const result = await api(action, {
    token: session.token,
    ...params
  });

  if (result.error === "unauthorized") {
    alert("Sesi berakhir. Silakan masuk kembali.");
    logout();
  }

  return result;
}

function choiceText(question, tier, value) {
  const index = Number(value);

  if (!Number.isInteger(index) || index < 1 || index > 4) {
    return "—";
  }

  return LETTERS[index - 1] + ". " + String(question[tier + index] || "");
}

function confidenceLabel(value) {
  return Number(value) === 1 ? "Yakin" : "Tidak yakin";
}

function classifyRows(questions, rows) {
  const questionMap = Object.fromEntries(
    questions.map((question) => [String(question.no), question])
  );

  return rows.map((row) => {
    const question = questionMap[String(row.soal_id)] || {};

    return {
      ...row,
      category: classify(
        Number(row.jawaban) === Number(question.kunci_a),
        Number(row.alasan) === Number(question.kunci_r),
        Number(row.yakin_jawaban) === 1,
        Number(row.yakin_alasan) === 1
      )
    };
  });
}

function renderSummary(data) {
  const summary = $("#summary");
  const total = data.length;
  const studentCount = new Set(data.map((item) => String(item.nis))).size;

  $("#response-count").textContent =
    total + " jawaban tercatat dari " + studentCount + " siswa";

  const categoryData = CATEGORIES.map((category) => {
    const count = data.filter((item) => item.category === category.key).length;
    const percent = total ? Math.round((count / total) * 100) : 0;

    return { ...category, count, percent };
  });

  summary.innerHTML = categoryData.map((category) =>
    '<article class="report-summary-card">' +
      '<span class="report-summary-label">' + esc(category.label) + '</span>' +
      '<strong>' + category.percent + '%</strong>' +
      '<progress class="report-progress ' + esc(category.key) +
        '" max="100" value="' + category.percent +
        '" aria-label="' + esc(category.label + ": " + category.percent + "%") +
        '">' + category.percent + '%</progress>' +
      '<small>' + category.count + ' jawaban</small>' +
    '</article>'
  ).join("");

  $("#chart-response-count").textContent = total + " jawaban";

  $("#category-chart").innerHTML = categoryData.map((category) =>
    '<div class="report-bar-chart-row" role="listitem">' +
      '<span class="report-bar-chart-label">' + esc(category.label) + '</span>' +
      '<progress class="report-chart-progress ' + esc(category.key) +
        '" max="100" value="' + category.percent +
        '" aria-label="' + esc(category.label + ": " + category.percent + "%") +
        '">' + category.percent + '%</progress>' +
      '<strong class="report-bar-chart-value">' +
        category.percent + '%</strong>' +
    '</div>'
  ).join("");
}

function renderQuestions(code, questions, data) {
  const container = $("#question-report");

  if (!questions.length) {
    container.innerHTML =
      '<p class="report-empty">Soal tidak ditemukan untuk tes ini.</p>';
    return;
  }

  container.innerHTML = questions.map((question) => {
    const responses = data.filter(
      (item) => String(item.soal_id) === String(question.no)
    );

    const detailUrl = "hasil-detail-soal.html?" + new URLSearchParams({
      kode: code,
      no: String(question.no)
    }).toString();

    return '<article class="report-link-row">' +
      '<span class="report-row-title">Soal ' +
        esc(question.no) + '</span>' +
      '<span class="report-row-meta">' +
        responses.length + ' respons</span>' +
      '<a class="report-detail-link" href="' +
        esc(detailUrl) + '">Detail</a>' +
    '</article>';
  }).join("");
}

function renderPatterns(data) {
  const counts = {};

  data.filter((item) => item.category === "miskonsepsi").forEach((item) => {
    const answer = LETTERS[Number(item.jawaban) - 1] || "?";
    const reason = LETTERS[Number(item.alasan) - 1] || "?";
    const label =
      "Soal " + item.soal_id + ": jawaban " + answer + " + alasan " + reason;

    counts[label] = (counts[label] || 0) + 1;
  });

  const topPatterns = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  $("#patterns").innerHTML = topPatterns.length
    ? topPatterns.map((item) =>
        '<li>' + esc(item[0]) +
        ' <strong>(' + item[1] + ' jawaban)</strong></li>'
      ).join("")
    : '<li>Belum ada pola miskonsepsi yang tercatat.</li>';
}

function renderStudents(code, data) {
  const container = $("#student-results");

  if (!data.length) {
    container.innerHTML =
      '<p class="report-empty">Belum ada siswa yang mengerjakan tes ini.</p>';
    return;
  }

  const students = {};

  data.forEach((item) => {
    const id = String(item.nis);

    if (!students[id]) {
      students[id] = {
        nama: item.nama,
        nis: item.nis
      };
    }
  });

  container.innerHTML = Object.values(students)
    .sort((a, b) => String(a.nama).localeCompare(String(b.nama), "id"))
    .map((student) => {
      const detailUrl = "hasil-detail-siswa.html?" + new URLSearchParams({
        kode: code,
        nis: String(student.nis)
      }).toString();

      return '<article class="report-link-row">' +
        '<span class="report-row-title">' + esc(student.nama) + '</span>' +
        '<a class="report-detail-link" href="' +
          esc(detailUrl) + '">Detail</a>' +
      '</article>';
    }).join("");
}

async function typesetReport() {
  if (!window.MathJax || !window.MathJax.typesetPromise) return;

  try {
    await window.MathJax.startup.promise;
    await window.MathJax.typesetPromise([$("#report-page-content")]);
  } catch (error) {
    console.warn("Rumus matematika belum dapat dirender:", error);
  }
}

async function loadReport() {
  if (!session) return;

  const code = new URLSearchParams(location.search).get("kode");
  const message = $("#report-msg");

  if (!code) {
    message.textContent = "Token tes tidak ditemukan pada alamat halaman.";
    $("#report-title").textContent = "Hasil tes tidak ditemukan";
    return;
  }

  message.textContent = "Memuat hasil tes...";

  const result = await call("results", { kode: code });

  if (!result.ok) {
    message.textContent = result.error || "Hasil tes gagal dimuat.";
    $("#report-title").textContent = "Hasil tes gagal dimuat";
    return;
  }

  const test = result.test || {};
  const questions = result.questions || [];
  const data = classifyRows(questions, result.rows || []);
  const uniqueStudents = new Set(data.map((item) => String(item.nis))).size;

  $("#report-title").textContent = test.materi || "Hasil tes";
  $("#report-subtitle").textContent =
    "Token " + (test.kode_tes || code) +
    " · Kelas " + (test.kelas || "—") +
    " · " + uniqueStudents + " siswa";

  message.textContent = "";

  renderSummary(data);
  renderQuestions(test.kode_tes || code, questions, data);
  renderPatterns(data);
  renderStudents(test.kode_tes || code, data);

  currentReport = {
    kode: test.kode_tes || code,
    questions,
    data
  };

  await typesetReport();
}

$("#export-csv").addEventListener("click", () => {
  if (!currentReport) return;

  const questionMap = Object.fromEntries(
    currentReport.questions.map((question) => [String(question.no), question])
  );

  const headers = [
    "waktu",
    "nama",
    "nis",
    "kelas",
    "nomor_soal",
    "isi_soal",
    "jawaban_siswa",
    "keyakinan_jawaban",
    "alasan_siswa",
    "keyakinan_alasan",
    "klasifikasi"
  ];

  const lines = currentReport.data.map((item) => {
    const question = questionMap[String(item.soal_id)] || {};

    const values = [
      item.waktu,
      item.nama,
      item.nis,
      item.kelas,
      item.soal_id,
      question.soal,
      choiceText(question, "a", item.jawaban),
      confidenceLabel(item.yakin_jawaban),
      choiceText(question, "r", item.alasan),
      confidenceLabel(item.yakin_alasan),
      categoryLabel(item.category)
    ];

    return values.map((value) =>
      '"' + String(value ?? "").replace(/"/g, '""') + '"'
    ).join(",");
  });

  const csv = "\ufeff" + [headers.join(","), ...lines].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "hasil-" + currentReport.kode + ".csv";
  link.click();

  URL.revokeObjectURL(url);
});

loadReport();