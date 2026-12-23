import { formatWon } from "../../src/format.js";
import { addDays, addMonths, deductions, judge } from "./model.js";
import { screens } from "./screens.js";

const app = document.getElementById("app");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

const freshState = () => ({
  screen: "start",
  history: [],
  printed: false,
  answers: Object.fromEntries(deductions.map((item) => [item.id, {}])),
  oneClick: true,
  filedElsewhere: null,
  hold: false,
  rejected: null,
});
let state = freshState();

const sum = (items) => items.reduce((total, item) => total + item.amount, 0);

/** 답에서 계산되는 값은 저장하지 않고 그릴 때마다 구합니다. */
function view() {
  const status = Object.fromEntries(
    deductions.map((item) => [item.id, judge(item, state.answers[item.id])]),
  );
  const filed = deductions.filter((item) => status[item.id] === "passed");
  return {
    ...state,
    status,
    filed,
    extra: sum(filed),
    finalExtra: sum(filed.filter((item) => item !== state.rejected)),
  };
}

function countUp(element) {
  const target = Number(element.dataset.count);
  const start = performance.now();
  const step = (now) => {
    const progress = Math.min(Math.max((now - start) / 1500, 0), 1);
    element.textContent = formatWon(target * (1 - (1 - progress) ** 3));
    if (progress < 1 && element.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function render({ moved = false } = {}) {
  const focused = document.activeElement;
  const radio = focused?.type === "radio" ? [focused.name, focused.value] : null;
  const action = focused?.dataset?.action;
  app.dataset.screen = state.screen;
  app.innerHTML = screens[state.screen](view());
  if (moved) {
    window.scrollTo(0, 0);
    app.querySelector("h1").focus({ preventScroll: true });
    if (!reducedMotion.matches) app.querySelectorAll("[data-count]").forEach(countUp);
  } else if (radio) {
    app.querySelector(`input[name="${radio[0]}"][value="${radio[1]}"]`)?.focus({ preventScroll: true });
  } else if (action) {
    app.querySelector(`[data-action="${action}"]`)?.focus({ preventScroll: true });
  }
}

function go(screen) {
  state.history.push(state.screen);
  state.screen = screen;
  render({ moved: true });
}

function finish(ending) {
  state.ending = ending;
  go("end");
}

const actions = {
  print() {
    state.printed = true;
    render({ moved: true });
  },
  back() {
    state.screen = state.history.pop() ?? "start";
    render({ moved: true });
  },
  to: go,
  free: () => finish("free"),
  "lookup-only": () => finish("lookup"),
  finish: () => finish("paid"),
  file() {
    const today = new Date();
    state.filedAt = today;
    state.resultBy = addMonths(today, 2);
    state.autoPayAt = addDays(today, 123);
    go("track");
  },
  hold() {
    state.hold = !state.hold;
    render();
  },
  result(kind) {
    // 부모님 공제를 신고했다면 피그마 M6과 같은 사례가 나옵니다.
    state.rejected = kind === "part" ? view().filed[0] : null;
    go(kind === "part" ? "reason" : "settle");
  },
  restart() {
    state = freshState();
    render({ moved: true });
  },
};

app.addEventListener("click", (event) => {
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const [name, value] = target.dataset.action.split(":");
  actions[name](value);
});

app.addEventListener("change", ({ target }) => {
  const { deduction, question } = target.dataset;
  if (deduction) state.answers[deduction][question] = target.value;
  else if (target.name === "oneclick") state.oneClick = target.value === "yes";
  else if (target.name === "elsewhere") state.filedElsewhere = target.value;
  render();
});

render();
