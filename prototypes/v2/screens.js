import { formatWon } from "../../src/format.js";
import { CONFIRMED, calculateFee, deductions, splitDeposit } from "./model.js";

const row = (label, value, className = "") =>
  `<div class="row ${className}"><dt>${label}</dt><dd>${value}</dd></div>`;
const button = (action, label, className = "primary", extra = "") =>
  `<button type="button" class="btn ${className}" data-action="${action}" ${extra}>${label}</button>`;
const date = (value) => `${value.getMonth() + 1}월 ${value.getDate()}일`;
const fullDate = (value) => `${value.getFullYear()}년 ${date(value)}`;

function page(title, body, actions, { back = true } = {}) {
  const backButton = back
    ? '<button type="button" class="back" data-action="back" aria-label="이전 화면">←</button>'
    : "";
  return `<header class="top">${backButton}<h1 tabindex="-1">${title}</h1></header>
    <main>${body}</main>
    <footer class="actions">${actions}</footer>`;
}

const pendingTotal = deductions.reduce((sum, item) => sum + item.amount, 0);

function start(state) {
  const total = CONFIRMED + pendingTotal;
  const share = (CONFIRMED / total) * 100;
  const items = deductions.map((item) => row(item.name, formatWon(item.amount), "pending")).join("");
  return `<main class="start ${state.printed ? "printed" : ""}">
      <p class="notice">역기획 학습용 비공식 시안 · 금액은 모두 예시</p>
      <div class="hero">
        ${
          state.printed
            ? `<h1 tabindex="-1">돌려받을 수 있는 예상 금액</h1>
               <p class="amount" data-count="${total}">${formatWon(total)}</p>`
            : `<h1 tabindex="-1" class="headline">내 환급금,<br />어디까지<br />진짜일까요?</h1>
               <p class="sub">자료로 확인된 돈과 확인이 필요한 돈을 나눠서 보여드려요.</p>`
        }
      </div>
      <section class="printer" aria-label="환급 영수증 출력기">
        ${
          state.printed
            ? '<p class="printer-label">환급 영수증이 나왔어요</p>'
            : button("print", "내 환급 영수증 뽑기", "print")
        }
        <div class="slot" aria-hidden="true"></div>
      </section>
      <div class="feed"><div class="feed-clip">
        <article class="receipt" ${state.printed ? "" : "inert"}>
          <h2>환급 영수증</h2>
          <div class="bar" aria-hidden="true"><i style="width:${share}%"></i></div>
          <dl>
            ${row("자료로 확인된 돈", formatWon(CONFIRMED), "confirmed strong")}
            ${row("확인이 필요한 돈", formatWon(pendingTotal), "pending strong")}
          </dl>
          <dl class="dashed">${items}</dl>
          <p class="small">예상 금액이에요. 요건이 맞지 않으면 돌려받은 세금과 가산세를 다시 낼 수 있어요.</p>
          <p class="small"><b>자료로 확인된 돈은 홈택스 원클릭에서도 무료예요.</b></p>
          ${button("to:check", `확인 필요 ${deductions.length}개 답하기 · 1분`)}
        </article>
      </div></div>
    </main>`;
}

const verdicts = {
  passed: ["good", "요건을 모두 충족해요. 신고 금액에 넣었어요."],
  excluded: ["off", "요건에 맞지 않아 뺐어요. 그대로 신고하면 나중에 다시 낼 수 있어요."],
  needsDocs: ["wait", "서류로 확인한 뒤 추가할 수 있어요. 지금 신고 금액에서는 뺐어요."],
};
const answerLabels = { yes: "예", no: "아니요", unknown: "모르겠어요" };

function question(deduction, item, answers) {
  const options = ["yes", "no", ...(item.allowUnknown ? ["unknown"] : [])];
  const id = `${deduction.id}-${item.id}`;
  return `<fieldset>
      <legend>${item.text}</legend>
      ${item.hint ? `<p class="small">${item.hint}</p>` : ""}
      <div class="options">${options
        .map(
          (value) => `<label><input type="radio" name="${id}" value="${value}"
            data-deduction="${deduction.id}" data-question="${item.id}"
            ${answers[item.id] === value ? "checked" : ""} /><span>${answerLabels[value]}</span></label>`,
        )
        .join("")}</div>
    </fieldset>`;
}

function check(state) {
  const cards = deductions
    .map((item) => {
      const verdict = verdicts[state.status[item.id]];
      return `<section class="card">
        <div class="card-head"><h2>${item.name}</h2><b>${formatWon(item.amount)}</b></div>
        ${item.questions.map((q) => question(item, q, state.answers[item.id])).join("")}
        <p class="verdict ${verdict?.[0] ?? ""}" role="status">${verdict?.[1] ?? ""}</p>
      </section>`;
    })
    .join("");
  const open = deductions.filter((item) => state.status[item.id] === "open").length;
  const action = open
    ? button("to:compare", `${open}개 더 답해 주세요`, "primary", "disabled")
    : button("to:compare", `${formatWon(CONFIRMED + state.extra)}으로 실수령액 비교하기`);
  return page("요건 확인", cards, action);
}

function compare(state) {
  const { refund, confirmedFee, extraFee, fee, net } = calculateFee(state.extra);
  const free = state.oneClick ? CONFIRMED : refund;
  const gap = net - free;
  const better = gap > 0;
  const freeName = state.oneClick ? "홈택스 원클릭 · 무료" : "홈택스에서 직접 신고 · 무료";
  const freeNote = state.oneClick
    ? "자료로 확인된 금액만 자동으로 안내돼요. 추가 공제는 직접 입력해 청구할 수 있어요."
    : "부양가족·월세 요건을 직접 확인하고 신고서를 써야 해요. 틀리면 본인이 바로잡아요.";
  const verdict = better
    ? `맡기면 <b>${formatWon(gap)}</b> 더 받아요`
    : `${state.oneClick ? "원클릭이" : "직접 하면"} <b>${formatWon(-gap)}</b> 더 받아요`;
  const explain = better
    ? "추가 공제를 찾아 신고한 만큼 실수령액이 늘었어요."
    : state.oneClick
      ? "추가로 신고할 공제가 없어서 무료로 받는 편이 나아요."
      : "이 차이가 요건 확인과 신고서 작성을 맡기는 값이에요.";
  const width = (value) => `${(value / Math.max(net, free)) * 100}%`;
  const body = `
    <p class="lead ${better ? "good-text" : "pending-text"}" role="status">${verdict}</p>
    <p class="small lead-note">${explain}</p>
    <fieldset class="card">
      <legend>국세청 원클릭 안내를 받으셨나요?</legend>
      <div class="options">
        <label><input type="radio" name="oneclick" value="yes" ${state.oneClick ? "checked" : ""} /><span>받았어요</span></label>
        <label><input type="radio" name="oneclick" value="no" ${state.oneClick ? "" : "checked"} /><span>못 받았어요</span></label>
      </div>
    </fieldset>
    <section class="card">
      <div class="card-head"><h2>${freeName}</h2><b class="big">${formatWon(free)}</b></div>
      <div class="meter"><i class="grey" style="width:${width(free)}"></i></div>
      <p class="small">${freeNote}</p>
    </section>
    <section class="card picked">
      <div class="card-head"><h2>맡겨서 신고하면</h2><b class="big brand-text">${formatWon(net)}</b></div>
      <div class="meter"><i style="width:${width(net)}"></i></div>
      <dl>
        ${row("예상 환급액", formatWon(refund))}
        ${row(`확인된 돈 ${formatWon(CONFIRMED)} × 5%`, `−${formatWon(confirmedFee)}`)}
        ${state.extra ? row(`추가 공제 ${formatWon(state.extra)} × 15%`, `−${formatWon(extraFee)}`) : ""}
        ${row("예상 이용료", `−${formatWon(fee)}`, "strong")}
      </dl>
      <p class="small">5%·15%는 이 시안이 제안하는 실험 요율이에요. 실제 삼쩜삼 요율이 아니에요.</p>
    </section>`;
  const primary = button("to:confirm", "신고 전 확인하기 · 결제는 입금 후");
  const freeAction = state.oneClick ? "무료 원클릭으로 받을게요" : "직접 신고할게요";
  const actions =
    better || !state.oneClick
      ? primary + button("free", freeAction, "secondary")
      : button("free", freeAction) + button("to:confirm", "그래도 맡길게요", "secondary");
  return page("실수령액 비교", body, actions);
}

function confirm(state) {
  const { refund, fee } = calculateFee(state.extra);
  const duplicated = state.filedElsewhere === "yes";
  const ready = state.filedElsewhere === "no";
  const body = `
    <section class="card brand-soft">
      <p class="lead brand-text">“신고하기”를 누르면<br />세무서에 신고가 접수돼요</p>
      <p class="small">여기까지는 조회였어요. 아래 내용을 확인해 주세요.</p>
    </section>
    <dl class="card stacked">
      ${row("신고 내용", "2021~2025년 귀속 종합소득세 환급")}
      ${row("신고 금액", formatWon(refund))}
      ${row("예상 이용료", `${formatWon(fee)} · 환급금이 들어온 뒤 결제`)}
      ${row("취소", "신고 접수 전까지만 할 수 있어요")}
    </dl>
    <fieldset class="card">
      <legend>홈택스에서 따로 신고하지 않으셨나요?</legend>
      <div class="options">
        <label><input type="radio" name="elsewhere" value="no" ${ready ? "checked" : ""} /><span>네, 안 했어요</span></label>
        <label><input type="radio" name="elsewhere" value="yes" ${duplicated ? "checked" : ""} /><span>신고했어요</span></label>
      </div>
      <p class="verdict ${duplicated ? "wait" : ""}" role="status">${
        duplicated ? "같은 내용을 두 번 신고할 수 있어요. 홈택스에서 신고 내역을 먼저 확인해 주세요." : ""
      }</p>
    </fieldset>`;
  return page(
    "신고 전 확인",
    body,
    button("file", "신고하기", "primary", ready ? "" : "disabled") +
      button("lookup-only", "신고하지 않고 조회만 끝내기", "secondary"),
  );
}

function track(state) {
  const { refund } = calculateFee(state.extra);
  const canReject = state.extra > 0;
  const body = `
    <section class="card">
      <p class="label">신고한 금액</p>
      <p class="amount">${formatWon(refund)}</p>
      <p class="brand-text"><b>늦어도 ${fullDate(state.resultBy)}까지 결과가 나와요</b></p>
      <p class="small">세무서는 청구를 받은 날부터 2개월 안에 결과를 알려줘야 해요.</p>
    </section>
    <ol class="card steps">
      <li class="done"><b>신고 접수 완료</b><span>${date(state.filedAt)} 접수</span></li>
      <li class="now" aria-current="step"><b>세무서 검토 중</b><span>서류 요청이 오면 바로 알려드려요</span></li>
      <li><b>환급금 입금</b><span>소득세 먼저, 지방소득세는 따로</span></li>
    </ol>
    <section class="card">
      <h2>이용료 자동 출금 안내</h2>
      <p>신고 후 123일인 <b>${fullDate(state.autoPayAt)}</b>이 지나면, 입금이 확인되지 않아도 미리 알린 뒤 이용료가 출금될 수 있어요.</p>
      ${button("hold", state.hold ? "출금 보류를 요청했어요" : "아직 안 들어왔어요 · 출금 보류", "secondary small-btn", `aria-pressed="${state.hold}"`)}
    </section>
    <section class="demo">
      <h2>시연용 · 세무서 결과 고르기</h2>
      <div class="demo-actions">
        ${button("result:all", "모두 인정", "secondary")}
        ${canReject ? button("result:part", "일부 제외", "secondary") : ""}
      </div>
    </section>`;
  return page("환급 진행 상황", body, "", { back: false });
}

function reason(state) {
  const before = CONFIRMED + state.extra;
  const { refund, confirmedFee, extraFee, fee, net } = calculateFee(state.finalExtra);
  const lines = state.filed
    .map((item) =>
      item === state.rejected
        ? row(item.name, `−${formatWon(item.amount)} · 제외`, "pending strong")
        : row(item.name, `${formatWon(item.amount)} · 인정`, "confirmed"),
    )
    .join("");
  const body = `
    <section class="card">
      <p class="label">최종 환급액</p>
      <p class="amount">${formatWon(refund)}</p>
      <p class="pending-text">신고한 ${formatWon(before)}에서 ${formatWon(before - refund)} 줄었어요</p>
    </section>
    <section class="card">
      <h2>항목별 증감</h2>
      <dl>${row("자료로 확인된 돈", `${formatWon(CONFIRMED)} · 그대로`)}${lines}</dl>
      <p class="verdict wait">${state.rejected.rejectReason} 세무서의 결정 통지를 기준으로 알려드려요.</p>
    </section>
    <section class="card">
      <h2>이용료도 다시 계산했어요</h2>
      <dl>
        ${row(`확인된 돈 ${formatWon(CONFIRMED)} × 5%`, formatWon(confirmedFee))}
        ${state.finalExtra ? row(`추가 공제 ${formatWon(state.finalExtra)} × 15%`, formatWon(extraFee)) : ""}
        ${row("최종 이용료", formatWon(fee), "strong")}
        ${row("최종 실수령", formatWon(net), "strong brand")}
      </dl>
    </section>`;
  return page("금액이 달라진 이유", body, button("to:settle", "입금 내역 보기"));
}

function settle(state) {
  const { refund, fee, net } = calculateFee(state.finalExtra);
  const { national, local, feeNow, feeLater } = splitDeposit(refund, fee);
  const body = `
    <section class="card">
      <p class="label">먼저 들어온 돈 · 소득세</p>
      <p class="amount" data-count="${national}">${formatWon(national)}</p>
      <dl>
        ${row("최종 환급액", formatWon(refund))}
        ${row("아직 안 들어온 돈", formatWon(local), "pending strong")}
      </dl>
      <p class="verdict info">덜 들어온 게 아니에요. 지방소득세 ${formatWon(local)}은 지자체가 따로 보내요.</p>
    </section>
    <section class="card">
      <h2>이용료는 들어온 만큼만</h2>
      <dl>
        ${row("전체 이용료 (제안 방식)", formatWon(fee))}
        ${row("지금 결제", formatWon(feeNow), "strong")}
        ${row("지방소득세 입금 후", formatWon(feeLater))}
        ${row("모두 끝나면 내 돈", formatWon(net), "strong brand")}
      </dl>
    </section>`;
  return page("환급금이 들어왔어요", body, button("finish", `${formatWon(feeNow)} 결제하기`));
}

const endings = {
  free: ["무료로 받는 길을 골랐어요", "홈택스에 로그인하면 환급 안내 대상인지 볼 수 있어요. 아무것도 신고되거나 결제되지 않았어요."],
  lookup: ["조회만 하고 끝냈어요", "아무것도 신고되거나 결제되지 않았어요."],
  paid: ["여기까지 확인했어요", "시안이라 실제로 신고되거나 결제되지 않았어요."],
};

function end(state) {
  const [title, text] = endings[state.ending];
  return page(title, `<p class="end-text">${text}</p>`, button("restart", "처음부터 다시 보기"), {
    back: false,
  });
}

export const screens = { start, check, compare, confirm, track, reason, settle, end };
