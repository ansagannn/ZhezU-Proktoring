function formatDuration(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return Math.floor(seconds / 60) + ' мин ' + (seconds % 60) + ' с';
}

function trackVisibility(hidden, now, state, record) {
  if (hidden && state.hiddenSince == null) {
    state.hiddenSince = now;
    record('Экзаменационная вкладка скрыта');
  } else if (!hidden && state.hiddenSince != null) {
    record('Возврат на вкладку через ' + formatDuration(now - state.hiddenSince));
    delete state.hiddenSince;
  }
}

function reviewError(decision, note) {
  return decision === 'Нарушение подтверждено' && !note.trim()
    ? 'Укажите основание для подтверждения нарушения.'
    : '';
}

const reviewRules = [
  {label:'Вкладка скрыта', limit:6, detail:'5–29 секунд: +1, от 30 секунд: +3. Начисление при возврате.'},
  {label:'Повышенная громкость', limit:2, detail:'Три последовательных измерения выше порога: +1 за эпизод.'},
  {label:'Тёмный кадр', limit:2, detail:'Три последовательных тёмных кадра при проверке раз в секунду: +1 за эпизод.'}
];

function reviewPoints(events) {
  let hiddenAt = null;
  const totals = reviewRules.map(() => 0);
  const points = events.map(([time, message]) => {
    let index = 0, weight = 0;
    if (message === 'Экзаменационная вкладка скрыта') {
      if (hiddenAt === null) hiddenAt = time;
    } else if (message.startsWith('Возврат на вкладку') && hiddenAt !== null) {
      const seconds = (time - hiddenAt) / 1000;
      weight = seconds >= 30 ? 3 : Number(seconds >= 5);
      hiddenAt = null;
    } else if (message === 'Повышенный уровень звука около 3 секунд') {
      index = 1; weight = 1;
    } else if (message === 'Тёмный кадр около 3 секунд') {
      index = 2; weight = 1;
    }
    const awarded = Math.min(weight, reviewRules[index].limit - totals[index]);
    totals[index] += awarded;
    return awarded;
  });
  const total = totals.reduce((sum,value) => sum + value, 0);
  const priority = total >= 6 ? 'Повышенный' : total >= 3 ? 'Средний' : 'Обычный';
  return {points,total,priority};
}

function rulesTable() {
  return '<details><summary>Как рассчитываются баллы проверки</summary><ul>' +
    reviewRules.map(rule => '<li><b>'+rule.label+'</b>. '+rule.detail+' Максимум '+rule.limit+'.</li>').join('') +
    '</ul><p>0–2 — обычный приоритет, 3–5 — средний, 6–10 — повышенный. Технический обрыв потока фиксируется без баллов.</p></details>';
}
