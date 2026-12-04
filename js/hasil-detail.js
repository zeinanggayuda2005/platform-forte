const session = requireRole("guru");
const $ = (selector) => document.querySelector(selector);
const LETTERS = ["A", "B", "C", "D"];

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

function categoryCounts(data) {
  return CATEGORIES.map((category) => {
    const count = data.filter((item) => item.category === category.key).length;

    return '<div class="report-category-count">' +
      '<span>' + esc(category.label) + '</span>' +
      '<strong>' + count + ' siswa</strong>' +
    '</div>';
  }).join("");
}

function responseGrid(question, item) {
  const answerCorrect = Number(item.jawaban) === Number(question.kunci_a);
  const reasonCorrect = Number(item.alasan) === Number(question.kunci_r);

  return '<div class="student-response-grid">' +
    '<div class="student-response-item">' +
      '<span class="student-response-label">Jawaban siswa</span>' +
      '<strong class="student-response-value">' +
        esc(choiceText(question, "a", item.jawaban)) +
      '</strong>' +
      '<small class="answer-mark ' +
        (answerCorrect ? "is-correct" : "is-wrong") + '">' +
        (answerCorrect ? "Benar" : "Belum tepat") +
      '</small>' +
    '</div>' +

    '<div class="student-response-item">' +
      '<span class="student-response-label">Keyakinan jawaban</span>' +
      '<strong class="student-response-value">' +
        confidenceLabel(item.yakin_jawaban) +
      '</strong>' +
    '</div>' +

    '<div class="student-response-item">' +
      '<span class="student-response-label">Alasan siswa</span>' +
      '<strong class="student-response-value">' +
        esc(choiceText(question, "r", item.alasan)) +
      '</strong>' +
      '<small class="answer-mark ' +
        (reasonCorrect ? "is-correct" : "is-wrong") + '">' +
        (reasonCorrect ? "Benar" : "Belum tepat") +
      '</small>' +
    '</div>' +

    '<div class="student-response-item">' +
      '<span class="student-response-label">Keyakinan alasan</span>' +
      '<strong class="student-response-value">' +
        confidenceLabel(item.yakin_alasan) +
      '</strong>' +
    '</div>' +
  '</div>';
}

function renderQuestionDetail(question, data) {
  const responses = data.filter(
    (item) => String(item.soal_id) === String(question.no)
  );

  const responseCards = responses.map((item) =>
    '<article class="student-response-card">' +
      '<div class="student-response-header">' +
        '<div>' +
          '<h3 class="student-response-question">' +
            esc(item.nama) + '</h3>' +
          '<p class="detail-response-meta">NIS/NISN ' +
            esc(item.nis) + ' · Kelas ' + esc(item.kelas) +
          '</p>' +
        '</div>' +
        '<span class="chip ' + esc(item.category) + '">' +
          esc(categoryLabel(item.category)) +
        '</span>' +
      '</div>' +
      responseGrid(question, item) +
    '</article>'
  ).join("");

  return '<section class="card report-detail-question-card">' +
    '<div class="report-section-heading">' +
      '<div><p class="eyebrow">Isi soal</p><h2>Soal ' +
        esc(question.no) + '</h2></div>' +
    '</div>' +
    '<p class="report-question-copy">' + esc(question.soal) + '</p>' +
    (question.gambar_url
      ? '<figure class="question-image-display report-question-image">' +
          '<img src="' + esc(question.gambar_url) +
            '" alt="Gambar pada soal ' + esc(question.no) +
            '" loading="lazy">' +
        '</figure>'
      : '') +
    '<div class="report-key-grid">' +
      '<div class="report-key-item"><span>Kunci jawaban</span><strong>' +
        esc(choiceText(question, "a", question.kunci_a)) +
      '</strong></div>' +
      '<div class="report-key-item"><span>Kunci alasan</span><strong>' +
        esc(choiceText(question, "r", question.kunci_r)) +
      '</strong></div>' +
    '</div>' +
  '</section>' +

  '<section class="card">' +
    '<div class="report-section-heading">' +
      '<div><p class="eyebrow">Ringkasan respons</p>' +
        '<h2>Klasifikasi Jawaban</h2></div>' +
      '<span class="report-count">' + responses.length + ' respons</span>' +
    '</div>' +
    '<div class="report-category-counts">' +
      categoryCounts(responses) +
    '</div>' +
  '</section>' +

  '<section class="card">' +
    '<div class="report-section-heading">' +
      '<div><p class="eyebrow">Respons peserta</p>' +
        '<h2>Jawaban Siswa</h2></div>' +
    '</div>' +
    (responseCards
      ? '<div class="student-response-list">' + responseCards + '</div>'
      : '<p class="report-empty">Belum ada respons untuk soal ini.</p>') +
  '</section>';
}

function renderStudentDetail(student, questions, data) {
  const questionMap = Object.fromEntries(
    questions.map((question) => [String(question.no), question])
  );

  const responseCards = data
    .sort((a, b) => Number(a.soal_id) - Number(b.soal_id))
    .map((item) => {
      const question = questionMap[String(item.soal_id)] || {};

      return '<article class="student-response-card">' +
        '<div class="student-response-header">' +
          '<h3 class="student-response-question">Soal ' +
            esc(item.soal_id) + '</h3>' +
          '<span class="chip ' + esc(item.category) + '">' +
            esc(categoryLabel(item.category)) +
          '</span>' +
        '</div>' +
        '<p class="report-question-copy">' +
          esc(question.soal || "") + '</p>' +
        (question.gambar_url
          ? '<figure class="question-image-display report-question-image">' +
              '<img src="' + esc(question.gambar_url) +
                '" alt="Gambar pada soal ' + esc(item.soal_id) +
                '" loading="lazy">' +
            '</figure>'
          : '') +
        responseGrid(question, item) +
      '</article>';
    }).join("");

  return '<section class="card">' +
    '<div class="report-section-heading">' +
      '<div><p class="eyebrow">Identitas peserta</p>' +
        '<h2>' + esc(student.nama) + '</h2></div>' +
    '</div>' +
    '<div class="student-result-meta">' +
      '<span><small>NIS/NISN</small><strong>' +
        esc(student.nis) + '</strong></span>' +
      '<span><small>Kelas</small><strong>' +
        esc(student.kelas) + '</strong></span>' +
      '<span><small>Jumlah soal</small><strong>' +
        data.length + '</strong></span>' +
    '</div>' +
  '</section>' +

  '<section class="card">' +
    '<div class="report-section-heading">' +
      '<div><p class="eyebrow">Rincian jawaban</p>' +
        '<h2>Jawaban Per Soal</h2></div>' +
    '</div>' +
    '<div class="student-response-list">' + responseCards + '</div>' +
  '</section>';
}

async function typesetDetail() {
  if (!window.MathJax || !window.MathJax.typesetPromise) return;

  try {
    await window.MathJax.startup.promise;
    await window.MathJax.typesetPromise([$("#report-page-content")]);
  } catch (error) {
    console.warn("Rumus matematika belum dapat dirender:", error);
  }
}

async function loadDetail() {
  if (!session) return;

  const params = new URLSearchParams(location.search);
  const code = params.get("kode");
  const number = params.get("no");
  const nis = params.get("nis");
  const type = document.body.dataset.detailType;
  const message = $("#detail-msg");
  const content = $("#detail-content");

  if (code) {
    $("#back-to-results").href =
      "hasil.html?kode=" + encodeURIComponent(code);
  }

  if (!code || !["soal", "siswa"].includes(type)) {
    $("#detail-title").textContent = "Detail tidak ditemukan";
    message.textContent = "Tautan detail tidak lengkap atau tidak valid.";
    return;
  }

  message.textContent = "Memuat detail tes...";

  const result = await call("results", { kode: code });

  if (!result.ok) {
    $("#detail-title").textContent = "Detail gagal dimuat";
    message.textContent = result.error || "Detail tes gagal dimuat.";
    return;
  }

  const test = result.test || {};
  const questions = result.questions || [];
  const rows = result.rows || [];

  const data = rows.map((row) => {
    const question = questions.find(
      (item) => String(item.no) === String(row.soal_id)
    ) || {};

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

  $("#detail-subtitle").textContent =
    (test.materi || "Tes") +
    " · Token " + (test.kode_tes || code) +
    " · Kelas " + (test.kelas || "—");

  message.textContent = "";

  if (type === "soal") {
    const question = questions.find(
      (item) => String(item.no) === String(number)
    );

    if (!question) {
      $("#detail-title").textContent = "Soal tidak ditemukan";
      message.textContent = "Nomor soal tidak ada pada tes ini.";
      return;
    }

    $("#detail-eyebrow").textContent = "Analisis soal";
    $("#detail-title").textContent = "Detail Soal " + question.no;
    content.innerHTML = renderQuestionDetail(question, data);
  } else {
    const studentRows = data.filter(
      (item) => String(item.nis) === String(nis)
    );

    if (!studentRows.length) {
      $("#detail-title").textContent = "Siswa tidak ditemukan";
      message.textContent = "Respons siswa tidak ditemukan pada tes ini.";
      return;
    }

    $("#detail-eyebrow").textContent = "Respons peserta";
    $("#detail-title").textContent = "Detail Jawaban Siswa";
    content.innerHTML = renderStudentDetail(
      studentRows[0],
      questions,
      studentRows
    );
  }

  await typesetDetail();
}

loadDetail();