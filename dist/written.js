const promptText =
  "Объясните закон Ома для участка цепи. Найдите ток при 12 В и 6 Ом. Как изменится ток, если при том же напряжении сопротивление удвоится? Обоснуйте ответ.";
const criteria = [
  "Формула закона Ома",
  "Подстановка значений",
  "Начальный ток",
  "Ток после изменения",
  "Объяснение зависимости",
];
function gradeWritten(text) {
  const s = text
    .toLowerCase()
    .replaceAll(",", ".")
    .replace(/[÷:]/g, "/")
    .replace(/\s/g, "");
  const has = (n) =>
    new RegExp(
      "(?:^|[^0-9.])" + n + "(?:\\.0+)?(?:а|a)(?![а-яa-z])",
      "iu",
    ).test(s.replace(/ампер[а-я]*/gu, "а")) ||
    new RegExp("(?:^|[^0-9.])" + n + "(?:а|a)(?=[.,;!]|$)").test(s);
  const relation =
    /керіпропорционал|обратнопропорционал|екіесе(азая|кемиді|төмендей)|уменьш\p{L}{0,6}в(два|2)раз|в(два|2)разаменьше|екіесегеазая/iu.test(
      s,
    );
  const hits = [
    /[iі]=[uvи]\/r|ток.*напряжен.*дел.*сопротивлен|кернеуді.*кедергіге.*бөл/iu.test(
      s,
    ),
    /12[вv]?\/6(?!\d)/u.test(s),
    has(2),
    has(1) && /12[вv]?\/12|12ом|удво|екіесе|2r|i2|i₂|і₂|болад|станет/iu.test(s),
    relation &&
      !/неуменьш|необратно|азаймай|пропорционалемес|увеличитсяв(два|2)раз/u.test(
        s,
      ),
  ];
  return { hits, suggested: hits.filter(Boolean).length * 4 };
}
function essayInput() {
  return (
    '<section><p class="cap">Письменное задание · 20 баллов</p><h2>' +
    promptText +
    '</h2><p>Покажите формулу, подстановку, оба значения тока в амперах и ход рассуждения.</p><textarea name="essay" id="essay" required maxlength="4000" rows="7" placeholder="Ваш ответ"></textarea><small id="length">0 / 4000</small></section>'
  );
}
function writtenReport(r) {
  if (!r.written) return "";
  const w = r.written;
  return (
    '<section><div class="row"><h2>Письменный ответ</h2><span class="pill blue">' +
    w.suggested +
    " / 20</span></div><p>" +
    promptText +
    '</p><blockquote translate="no">' +
    esc(w.text) +
    "</blockquote><p>Предварительная проверка по формулам и словам. Каждый найденный критерий даёт 4 балла. Проверьте смысл ответа вручную.</p>" +
    criteria
      .map(
        (c, i) =>
          '<div class="row item"><b>' +
          c +
          '</b><span class="pill ' +
          (w.hits[i] ? "green" : "amber") +
          '">' +
          (w.hits[i] ? "Найдено" : "Проверить") +
          "</span></div>",
      )
      .join("") +
    '<div class="item"><label>Оценка преподавателя <select id="grade"><option value="">Ожидает проверки</option>' +
    Array.from(
      { length: 21 },
      (_, i) =>
        '<option value="' +
        i +
        '" ' +
        (w.final === i ? "selected" : "") +
        ">" +
        i +
        " / 20</option>",
    ).join("") +
    '</select></label><p id="result"></p><small>При изменении балла укажите причину в заключении.</small></div></section>'
  );
}
