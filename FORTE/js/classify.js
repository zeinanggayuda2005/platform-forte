const CATEGORIES = [
  { key: "paham", label: "Paham Konsep" },
  { key: "sebagian", label: "Paham Sebagian" },
  { key: "miskonsepsi", label: "Miskonsepsi" },
  { key: "tidak", label: "Tidak Paham" }
];

function categoryLabel(key) {
  const category = CATEGORIES.find((item) => item.key === key);
  return category ? category.label : "—";
}

function classify(answerCorrect, reasonCorrect, answerSure, reasonSure) {
  const pattern = [
    answerCorrect,
    answerSure,
    reasonCorrect,
    reasonSure
  ].map((value) => value ? "1" : "0").join("");

  let category;

  if (pattern === "1111") {
    category = "paham";
  } else if (pattern === "0101" || pattern === "1101") {
    category = "miskonsepsi";
  } else if (pattern === "0000") {
    category = "tidak";
  } else {
    category = "sebagian";
  }

  return category;
}