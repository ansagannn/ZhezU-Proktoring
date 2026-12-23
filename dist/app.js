const $ = (s) => document.querySelector(s),
  app = $("#app"),
  qs = [
    ["Какой прибор измеряет силу тока?", "Вольтметр", "Амперметр", "Омметр", 1],
    [
      "Сопротивление 6 Ом, напряжение 12 В. Чему равна сила тока?",
      "2 А",
      "6 А",
      "72 А",
      0,
    ],
    ["В каких единицах измеряют мощность?", "Джоули", "Герцы", "Ватты", 2],
  ];
const esc = (x) =>
    String(x).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  date = (t) => new Date(t).toLocaleString("ru-RU"),
  clock = (t) => new Date(t).toLocaleTimeString("ru-RU");
qs.push(
  [
    "Как соединяют вольтметр с участком цепи?",
    "Последовательно",
    "Параллельно",
    "Вместо источника",
    1,
  ],
  [
    "Мощность нагревателя 1 кВт. Сколько энергии он потребляет за 2 часа?",
    "0,5 кВт·ч",
    "1 кВт·ч",
    "2 кВт·ч",
    2,
  ],
);
const decisions = [
    "Ожидает проверки",
    "Замечаний нет",
    "Требует разбора",
    "Нарушение подтверждено",
  ],
  key = "zhezu-exams-v1",
  title = "Основы электротехники";
let active,
  records = [],
  notice = "",
  page = "",
  timer,
  live = {},
  bus = window.BroadcastChannel ? new BroadcastChannel("zhezu-live-v2") : null;
function read() {
  try {
    records = JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    notice = "Хранилище недоступно";
  }
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(records));
    notice = "";
  } catch {
    notice = "Отчёт доступен только до обновления страницы. Сохраните PDF.";
  }
}
read();
const nameOf = (r) => r.name || "Демо-студент",
  score = (r) =>
    r.written
      ? r.answers.filter((a, j) => a === qs[j][4]).length * 16 +
        (r.written.final ?? r.written.suggested)
      : Math.round(
          (100 * r.answers.filter((a, j) => a === qs[j][4]).length) /
            r.answers.length,
        );
const paths = [
  "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  "M2 12h5l3-8 4 16 3-8h5",
  "M5 3h14v18H5z M9 8h6M9 12h6M9 16h3",
  "M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9M12 7v5l3 2",
  "M3 18l6-6 4 4 8-10M16 6h5v5",
  "M4 12h16M14 6l6 6-6 6",
];
const icon = (i) =>
  '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="' +
  paths[i] +
  '"/></svg>';
function nav(n) {
  page = n;
  scrollTo(0, 0);
  $("#links").innerHTML =
    n < 0
      ? ""
      : ["Обзор", "Мониторинг", "Отчёты"]
          .map(
            (x, i) =>
              '<button class="' +
              (i === n ? "chosen" : "") +
              '" onclick="' +
              ["home()", "monitor()", "archive()"][i] +
              '">' +
              icon(i) +
              x +
              "</button>",
          )
          .join("");
}
function stats(data) {
  return (
    '<div class="stats">' +
    data
      .map(
        ([x, y, i], j) =>
          '<article><span class="ico ' +
          ["blue", "amber", "green"][j] +
          '">' +
          icon(i) +
          "</span><div><small>" +
          x +
          "</small><b>" +
          esc(y) +
          "</b></div></article>",
      )
      .join("") +
    "</div>"
  );
}
function art() {
  let lines = "";
  for (let i = 0; i < 38; i++) {
    let d = "";
    for (let x = 0; x <= 620; x += 4) {
      let y = 125 + Math.sin(x / 69 + i * 0.049) * (25 + x * 0.11) + i * 1.35;
      d += (x ? " L" : "M") + x + " " + y.toFixed(1);
    }
    lines +=
      '<path d="' +
      d +
      '" stroke="' +
      (i % 6 ? "#71b6ff" : "#b7eaff") +
      '" opacity="' +
      (0.17 + i * 0.011) +
      '"/>';
  }
  return (
    '<svg class="art" viewBox="0 0 620 260" preserveAspectRatio="none" fill="none"><defs><linearGradient id="fade"><stop stop-color="white" stop-opacity="0"/><stop offset=".6" stop-color="white"/></linearGradient><mask id="m"><rect width="620" height="260" fill="url(#fade)"/></mask></defs><g mask="url(#m)">' +
    lines +
    "</g></svg>"
  );
}
function home() {
  nav(0);
  if (!notice) read();
  app.innerHTML =
    '<h1>Центр экзаменов</h1><p>Жезказганский университет имени О. А. Байконурова</p><section class="hero">' +
    art() +
    "<small>Пробный экзамен</small><h2>" +
    title +
    '</h2><p>5 тестовых вопросов · 1 письменное задание · 100 баллов</p><button onclick="prep()">Начать попытку ' +
    icon(5) +
    "</button></section>" +
    stats([
      ["Завершено", records.length, 2],
      [
        "На проверке",
        records.filter((r) => [decisions[0], decisions[2]].includes(r.review))
          .length,
        3,
      ],
      [
        "Средний балл",
        records.length
          ? Math.round(
              records.reduce((s, r) => s + score(r), 0) / records.length,
            )
          : "—",
        4,
      ],
    ]) +
    '<section><div class="row"><h2>Последние попытки</h2><button class="ghost" onclick="archive()">Все отчёты ' +
    icon(5) +
    '</button></div><div id="list"></div></section><small>Данные хранятся в этом браузере. Для демонстрации используйте псевдоним.</small>';
  list(true);
}
function list(short = false) {
  let items = records.map((r, i) => ({ r, i }));
  if (!short)
    items = items.filter(
      ({ r }) =>
        nameOf(r).toLowerCase().includes($("#query").value.toLowerCase()) &&
        (!$("#filter").value || r.review === $("#filter").value),
    );
  $("#list").innerHTML =
    items
      .slice(0, short ? 3 : items.length)
      .map(
        ({ r, i }) =>
          '<div class="row item"><div><b>' +
          esc(nameOf(r)) +
          "</b><br><small>" +
          date(r.start) +
          "</small></div><div>" +
          score(r) +
          " / 100<br><small>Приоритет " +
          reviewPoints(r.events).total +
          ' / 10</small></div><span class="pill ' +
          (r.review === decisions[1] ? "green" : "amber") +
          '">' +
          esc(r.review) +
          '</span><button onclick="report(' +
          i +
          ')">Открыть</button></div>',
      )
      .join("") ||
    '<div class="row item"><p>' +
      (records.length ? "Нет совпадений" : "Завершённых попыток пока нет") +
      '</p><button class="blue" onclick="report(-1)">Посмотреть пример отчёта</button></div>';
}
function archive() {
  nav(2);
  if (!notice) read();
  app.innerHTML =
    '<h1>Отчёты прокторинга</h1><section><div class="row"><input id="query" placeholder="Поиск по участнику" oninput="list()"><select id="filter" onchange="list()"><option value="">Все статусы</option>' +
    decisions
      .map((d) => "<option value='" + d + "'>" + d + "</option>")
      .join("") +
    '</select><button onclick="report(-1)">Пример отчёта</button></div><div id="list"></div></section>';
  list();
}
function send(done = false) {
  if (active)
    bus?.postMessage({
      id: active.start,
      name: active.name,
      count: active.count,
      events: active.events.slice(-10),
      total: reviewPoints(active.events).total,
      devices: active.devices,
      done,
    });
}
if (bus)
  bus.onmessage = ({ data: d }) => {
    if (d.ask) return send();
    if (d.done) delete live[d.id];
    else live[d.id] = { ...d, seen: Date.now() };
    if (page === 1) drawLive();
  };
function monitor() {
  nav(1);
  app.innerHTML =
    '<h1>Мониторинг</h1><p>Сессии в других окнах этого браузера и профиля. Изображение и звук не передаются.</p><section><div class="row"><h2>Активные попытки</h2><a class="button primary" href="?student" target="_blank" rel="noopener">Открыть окно студента ↗</a></div><div id="sessions"></div></section><p>Для демонстрации расположите окна рядом. Скрытие экзаменационной вкладки попадёт в журнал.</p>';
  bus?.postMessage({ ask: true });
  drawLive();
}
function drawLive() {
  $("#sessions").innerHTML =
    Object.values(live)
      .filter((d) => Date.now() - d.seen < 90000)
      .map(
        (d) =>
          '<div class="item"><b>' +
          esc(d.name) +
          "</b> · " +
          d.count +
          " из 6 · Приоритет " +
          d.total +
          "/10 · " +
          (d.devices ? "С устройствами" : "Без устройств") +
          "<br><small>Последний сигнал в " +
          clock(d.seen) +
          "</small>" +
          events(d.events) +
          "</div>",
      )
      .join("") ||
    '<p class="item">' +
      (bus
        ? "Нет активных попыток. Начните тест в окне студента."
        : "Этот браузер не поддерживает связь между окнами.") +
      "</p>";
}
setInterval(() => {
  if (page === 1) drawLive();
}, 3000);
function events(e) {
  return e
    .slice()
    .reverse()
    .map(
      ([t, m]) =>
        '<div class="event"><small>' +
        clock(t) +
        "</small> · " +
        esc(m) +
        "</div>",
    )
    .join("");
}
function log(msg) {
  if (!active) return;
  active.events.push([Date.now(), msg]);
  $("#feed").innerHTML = events(active.events.slice(-8));
  send();
}
document.onvisibilitychange = () => {
  if (active) trackVisibility(document.hidden, Date.now(), active, log);
};
window.onpagehide = () => {
  send(true);
  stopMedia();
};
window.onbeforeunload = (e) => {
  if (active) {
    e.preventDefault();
    e.returnValue = true;
  }
};
function start() {
  if (!stream) epoch++;
  active = {
    name: $("#name").value.trim() || "Демо-студент",
    start: Date.now(),
    devices: !!stream,
    identity: identity,
    count: 0,
    checks: 0,
    phoneChecks: 0,
    events: [],
    review: decisions[0],
    note: "",
  };
  nav(-1);
  app.innerHTML =
    '<div class="row"><h1>' +
    title +
    '</h1><button onclick="abortExam()">Прервать</button></div><div class="grid"><form>' +
    qs
      .map(
        ([q, ...opts], i) =>
          '<section><p class="cap">Вопрос ' +
          (i + 1) +
          " из 6</p><h2>" +
          q +
          "</h2>" +
          opts
            .slice(0, 3)
            .map(
              (o, j) =>
                '<label><input required type="radio" name="q' +
                i +
                '" value="' +
                j +
                '">' +
                o +
                "</label>",
            )
            .join("") +
          "</section>",
      )
      .join("") +
    essayInput() +
    '<button class="primary">Завершить экзамен</button></form><aside><section><div class="row"><b id="time">00:00</b><span id="progress">0 из 6</span></div><progress max="6" value="0"></progress><p>' +
    esc(active.name) +
    "</p>" +
    preview() +
    '<p>Журнал наблюдений</p><div class="events" id="feed">Сессия началась</div></section></aside></div>';
  if (stream) {
    $("video").srcObject = stream;
    $("#mediaBox").insertAdjacentHTML(
      "beforeend",
      '<p id="phone">Запуск поиска телефона…</p><p id="recheck">Ожидание эталона лица</p>',
    );
    startPhone(epoch);
  } else $("#mediaBox").hidden = true;
  $("form").oninput = () => {
    $("#length").textContent = $("#essay").value.length + " / 4000";
    $("#essay").setCustomValidity(
      $("#essay").value.trim() ? "" : tr("Введите ответ"),
    );
    active.count =
      document.querySelectorAll("input:checked").length +
      Number(!!$("#essay").value.trim());
    $("progress").value = active.count;
    $("#progress").textContent = active.count + " из 6";
    send();
  };
  $("form").onsubmit = (e) => {
    e.preventDefault();
    let f = new FormData(e.target);
    active.answers = qs.map((q, i) => Number(f.get("q" + i)));
    let text = f.get("essay").trim();
    active.written = { text, ...gradeWritten(text), final: null };
    active.end = Date.now();
    if (!notice) read();
    records.unshift(active);
    end();
    save();
    report(0);
  };
  send();
  timer = setInterval(() => {
    let s = Math.floor((Date.now() - active.start) / 1000);
    $("#time").textContent = [Math.floor(s / 60), s % 60]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
    send();
  }, 1000);
}
function end() {
  send(true);
  clearInterval(timer);
  active = null;
  stopMedia();
}
function abortExam() {
  if (confirm(tr("Прервать попытку без сохранения ответов?"))) {
    end();
    home();
  }
}
function sample() {
  let t = Date.now() - 420000;
  return {
    start: t,
    end: t + 350000,
    name: "Пример · Студент 01",
    devices: true,
    identity: "Сверка не проводилась",
    answers: [1, 0, 2, 0, 1],
    written: {
      text: "I = U/R = 12/6 = 2 A. R = 12 Ом. I₂ = 12/12 = 1 A.",
      ...gradeWritten("I = U/R = 12/6 = 2 A. R = 12 Ом. I₂ = 12/12 = 1 A."),
      final: null,
    },
    review: decisions[0],
    note: "",
    events: [
      [t + 32000, "Повышенный уровень звука около 3 секунд"],
      [t + 108000, "Экзаменационная вкладка скрыта"],
      [t + 144000, "Возврат на вкладку через 0 мин 36 с"],
      [t + 250000, "Лицо не обнаружено в трёх проверках подряд"],
    ],
  };
}
function report(i) {
  nav(2);
  let r = i < 0 ? sample() : records[i],
    audit = reviewPoints(r.events),
    n = r.answers.length;
  const choices = [
    "Не разобрано",
    "Снято",
    "Нужна проверка",
    "Подтверждено проктором",
  ];
  function options(items, current) {
    return items
      .map(
        (x) =>
          "<option value='" +
          x +
          "' " +
          (x === current ? "selected" : "") +
          ">" +
          x +
          "</option>",
      )
      .join("");
  }
  app.innerHTML =
    '<div class="row"><button class="ghost" onclick="archive()">← Все отчёты</button><div class="line"><button id="json">Скачать JSON</button><button id="print">Печать / PDF</button></div></div><h1>' +
    (i < 0 ? "Пример отчёта" : "Отчёт о попытке") +
    "</h1><p>" +
    esc(nameOf(r)) +
    " · " +
    date(r.start) +
    " – " +
    clock(r.end) +
    " · " +
    title +
    "</p>" +
    stats([
      [
        r.written && r.written.final == null
          ? "Предварительный балл"
          : "Знания",
        score(r) + " / 100",
        4,
      ],
      ["Приоритет", audit.total + " / 10", 2],
      ["Длительность", formatDuration(r.end - r.start), 3],
    ]) +
    "<section><h2>Журнал наблюдений</h2><p>Устройства при старте " +
    (r.devices ? "подключены" : "отключены") +
    " · " +
    esc(r.identity || "Сверка не проводилась") +
    (r.devices && r.checks != null
      ? "<br>Сверок лица — " +
        r.checks +
        " · Проверок телефона — " +
        r.phoneChecks
      : "") +
    "</p><p>" +
    audit.priority +
    " приоритет. События не снижают оценку. Сигналы модели лица требуют ручной проверки и дают 0 баллов.</p>" +
    rulesTable() +
    (r.events.length
      ? '<div class="ribbon">' +
        r.events
          .map(
            ([t]) =>
              '<i style="left:' +
              (100 * (t - r.start)) / Math.max(1, r.end - r.start) +
              '%"></i>',
          )
          .join("") +
        '</div><div class="row"><small>' +
        clock(r.start) +
        "</small><small>" +
        clock(r.end) +
        "</small></div>"
      : "<p>Событий не зарегистрировано.</p>") +
    r.events
      .map(
        ([t, m], j) =>
          '<div class="row item"><div><small>' +
          clock(t) +
          " · +" +
          audit.points[j] +
          "</small><br>" +
          esc(m) +
          '</div><select aria-label="Решение по событию ' +
          (j + 1) +
          '" class="mark">' +
          options(choices, r.marks?.[j]) +
          '</select><b class="print"></b></div>',
      )
      .join("") +
    "</section><section><h2>Проверка по ключу · " +
    r.answers.filter((a, j) => a === qs[j][4]).length +
    " из " +
    n +
    "</h2>" +
    r.answers
      .map(
        (a, j) =>
          '<div class="item"><b>' +
          qs[j][0] +
          '</b><br><span class="pill ' +
          (a === qs[j][4] ? "green" : "amber") +
          '">' +
          qs[j][a + 1] +
          "</span> · Верный ответ — " +
          qs[j][qs[j][4] + 1] +
          "</div>",
      )
      .join("") +
    "</section>" +
    writtenReport(r) +
    '<section><h2>Заключение проктора</h2><select id="decision">' +
    options(decisions, r.review) +
    '</select><label class="hide">Обоснование<textarea maxlength="2000" id="note">' +
    esc(r.note) +
    '</textarea></label><div class="print" id="summary"></div><button class="primary" id="review">' +
    (i < 0 ? "Применить к примеру" : "Сохранить заключение") +
    '</button><p id="msg" role="status">' +
    (i < 0 ? "Учебный пример не сохраняется." : notice) +
    '</p><div id="history"></div></section>';
  function draft() {
    return {
      ...r,
      ...(r.written
        ? {
            written: {
              ...r.written,
              final:
                $("#grade").value === "" ? null : Number($("#grade").value),
            },
          }
        : {}),
      marks: [...document.querySelectorAll(".mark")].map((x) => x.value),
      review: $("#decision").value,
      note: $("#note").value.trim(),
    };
  }
  function sync() {
    if (r.written) {
      let d = draft();
      $("#result").textContent =
        (d.written.final == null ? "Предварительный балл" : "Итоговый балл") +
        " · " +
        score(d) +
        " / 100";
      $(".stats article b").textContent = score(d) + " / 100";
      $(".stats article small").textContent =
        d.written.final == null ? "Предварительный балл" : "Знания";
    }
    document
      .querySelectorAll(".mark")
      .forEach((x) => (x.nextElementSibling.textContent = x.value));
    $("#summary").innerHTML =
      esc(draft().review) +
      '<br><span translate="no">' +
      esc(draft().note) +
      "</span>";
    $("#history").innerHTML = (r.history || [])
      .map(
        (h) =>
          "<p>" +
          date(h.time) +
          " · " +
          esc(h.review) +
          (h.grade != null ? " · " + h.grade + " / 20" : "") +
          " · " +
          '<span translate="no">' +
          esc(h.note) +
          "</span>" +
          "</p>",
      )
      .join("");
  }
  sync();
  app.oninput = () => {
    if ($("#decision")) sync();
  };
  const valid = (d) => {
    let err =
      (d.written &&
      d.written.final != null &&
      d.written.final !== d.written.suggested &&
      !d.note
        ? "Обоснуйте изменение оценки."
        : "") ||
      reviewError(d.review, d.note) ||
      (!d.note && d.marks.includes(choices[3])
        ? "Укажите основание для подтверждения события."
        : "");
    if (err) {
      $("#msg").textContent = err;
      $("#note").focus();
    }
    return !err;
  };
  $("#review").onclick = () => {
    let d = draft();
    if (!valid(d)) return;
    if (i >= 0 && !notice) {
      read();
      let current = records.find((x) => x.start === r.start);
      if (JSON.stringify(current) !== JSON.stringify(r)) {
        $("#msg").textContent =
          "Отчёт изменился в другом окне. Откройте его заново.";
        return;
      }
      r = current;
    }
    Object.assign(r, d);
    (r.history ??= []).unshift({
      time: Date.now(),
      review: d.review,
      note: d.note,
      marks: d.marks,
      grade: d.written?.final,
    });
    if (i >= 0) save();
    sync();
    $("#msg").textContent =
      i < 0 ? "Применено только к примеру." : notice || "Заключение сохранено";
  };
  $("#print").onclick = () => {
    if (valid(draft())) {
      sync();
      print();
    }
  };
  $("#json").onclick = () => {
    let d = draft();
    if (!valid(d)) return;
    let a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            {
              ...d,
              example: i < 0,
              score: score(d),
              audit,
              questions: qs.slice(0, n),
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    a.download = "ZhezU-" + r.start + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
}
