import { formatWon } from "../../src/format.js";
import {
  CONFIRMED,
  HOSPITAL_DEADLINE_DAYS,
  calculateFee,
  clinics,
  deductions,
  freeFinds,
  paidAmount,
  settleInsurance,
  splitDeposit,
} from "./model.js";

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
const taxFound = CONFIRMED + pendingTotal;
const hospitalFound = clinics.reduce((sum, clinic) => sum + clinic.expected, 0);
const totalFound = taxFound + hospitalFound + freeFinds.government + freeFinds.points;

const segments = (parts) =>
  `<div class="bar" aria-hidden="true">${parts
    .map(([amount, color]) => `<i class="${color}" style="flex:${amount}"></i>`)
    .join("")}</div>`;
const foundBar = segments([
  [taxFound, "blue"],
  [hospitalFound, "orange"],
  [freeFinds.government, "green"],
  [freeFinds.points, "grey"],
]);

function start(state) {
  return `<main class="start ${state.printed ? "printed" : ""}">
      <p class="notice">역기획 학습용 비공식 시안 · 금액은 모두 예시</p>
      <div class="hero">
        ${
          state.printed
            ? `<h1 tabindex="-1">지금까지 찾은 예상 금액</h1>
               <p class="amount" data-count="${totalFound}">${formatWon(totalFound)}</p>`
            : `<h1 tabindex="-1" class="headline">내가 놓친 돈,<br />영수증<br />한 장으로</h1>
               <p class="sub">세금부터 병원비, 포인트까지 흩어진 돈을 모아 보여드려요.</p>`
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
          ${foundBar}
          <dl>
            ${row("세금", formatWon(taxFound), "strong")}
            ${row("병원비", formatWon(hospitalFound), "strong")}
            ${row("숨은 환급금 · 무료", formatWon(freeFinds.government), "confirmed strong")}
            ${row("포인트 · 무료", formatWon(freeFinds.points), "confirmed strong")}
          </dl>
          <p class="small">모두 예상 금액이에요. 결정하는 곳과 비용 방식이 달라서 따로 보여드려요.</p>
          ${button("home", "내 환급함 열기")}
        </article>
      </div></div>
    </main>`;
}

const chip = (label, kind) => `<span class="chip ${kind}">${label}</span>`;

function taxCard(state) {
  const filedAmount = CONFIRMED + state.extra;
  const { refund, fee } = calculateFee(state.finalExtra);
  const { feeNow, feeLater } = splitDeposit(refund, fee);
  return {
    new: {
      amount: taxFound,
      chip: chip(state.open ? `확인 필요 ${state.open}개` : "신고 전", "wait"),
      note: "결정: 세무서 · 이용료는 입금 후",
      to: "to:result",
    },
    filed: {
      amount: filedAmount,
      chip: chip("세무서 검토 중", "info"),
      note: `늦어도 ${state.resultBy ? date(state.resultBy) : ""}까지 결과가 나와요`,
      to: "to:track",
    },
    deposited: {
      amount: refund,
      chip: chip("입금 확인", "good"),
      note: `지금 낼 이용료 ${formatWon(feeNow)}`,
      to: "to:settle",
    },
    paid: {
      amount: refund,
      chip: chip("소득세 정산 완료", "good"),
      note: `지방소득세가 들어오면 이용료 ${formatWon(feeLater)} 결제`,
      to: "to:settle",
    },
  }[state.taxStage];
}

const hubCard = (color, title, amount, chips, note, action) => {
  const inner = `<span class="card-head"><b class="card-title">${title}</b><b>${formatWon(amount)}</b></span>
    ${chips}<span class="small">${note}</span>`;
  return action
    ? `<button type="button" class="card hub-card ${color}" data-action="${action}">${inner}</button>`
    : `<section class="card hub-card ${color}">${inner}</section>`;
};

function hub(state) {
  const tax = taxCard(state);
  const urgent = clinics.some((clinic) => clinic.deadline && state.claims[clinic.id] === "reviewing");
  const cards = [
    {
      kinds: state.taxStage === "new" || state.taxStage === "deposited" ? ["todo"] : [],
      html: hubCard("blue", "세금 · 종합소득세", tax.amount, tax.chip, tax.note, tax.to),
    },
    {
      kinds: urgent ? ["todo"] : [],
      html: hubCard(
        "orange",
        "병원비 · 실손보험",
        hospitalFound,
        urgent ? chip(`청구 시효 D-${HOSPITAL_DEADLINE_DAYS}`, "wait") : chip("심사 결과 도착", "good"),
        "결정: 보험사 · 먼저 내고 받은 만큼만 정산",
        "to:insure",
      ),
    },
    {
      kinds: state.governmentDone ? ["free"] : ["todo", "free"],
      html: `<section class="card hub-card green">
        <span class="card-head"><b class="card-title">숨은 환급금 · 정부24</b><b>${formatWon(freeFinds.government)}</b></span>
        ${chip("무료", "good")}
        <span class="small">결정: 각 기관 · 기관 사이트에서 직접 신청</span>
        ${button("government", state.governmentDone ? "신청했어요" : "신청했다고 표시하기", "secondary small-btn", `aria-pressed="${state.governmentDone}"`)}
      </section>`,
    },
    {
      kinds: ["todo", "free"],
      html: hubCard("grey", "포인트 · 소멸 예정", freeFinds.points, chip("무료", "good"), "1월 31일 소멸 전에 현금으로 바꾸세요"),
    },
  ];
  const filters = [
    ["all", "전체"],
    ["todo", "할 일 있음"],
    ["free", "무료로 받기"],
  ];
  const shown = cards.filter((card) => state.filter === "all" || card.kinds.includes(state.filter));
  const body = `
    ${state.flash ? `<p class="verdict good" role="status">${state.flash}</p>` : ""}
    <section class="card">
      <p class="label">혼자 챙기기 어려운 돈, 지금까지 찾은 금액</p>
      <p class="amount">${formatWon(totalFound)}</p>
      ${foundBar}
      <p class="small">처음 찾았을 때의 예상 금액이에요. 결정이 나면 카드마다 금액이 바뀌어요.</p>
    </section>
    <fieldset>
      <legend class="hidden">보여줄 항목</legend>
      <div class="options">${filters
        .map(
          ([value, label]) => `<label><input type="radio" name="filter" value="${value}" ${
            state.filter === value ? "checked" : ""
          } /><span>${label}</span></label>`,
        )
        .join("")}</div>
    </fieldset>
    ${shown.map((card) => card.html).join("")}`;
  return page(
    "내 환급함",
    body,
    urgent
      ? button("to:insure", `급한 것부터 · 병원비 시효 D-${HOSPITAL_DEADLINE_DAYS} 확인`)
      : button(tax.to, "다음 · 세금 환급 확인"),
    { back: false },
  );
}

function result() {
  const body = `
    <section class="card">
      <p class="label">돌려받을 수 있는 예상 금액</p>
      <p class="amount" data-count="${taxFound}">${formatWon(taxFound)}</p>
      ${segments([
        [CONFIRMED, "green"],
        [pendingTotal, "orange"],
      ])}
      <dl>
        ${row("자료로 확인된 금액", formatWon(CONFIRMED), "confirmed strong")}
        ${row("요건 확인이 필요한 금액", formatWon(pendingTotal), "pending strong")}
      </dl>
      <p class="small">예상 금액이에요. 요건이 맞지 않으면 돌려받은 세금과 가산세를 다시 낼 수 있어요.</p>
    </section>
    <section class="card pending-soft">
      <h2>확인이 필요한 항목 ${deductions.length}개</h2>
      <dl>${deductions.map((item) => row(item.name, formatWon(item.amount), "pending")).join("")}</dl>
    </section>
    <section class="card">
      <h2>자료로 확인된 금액은 원클릭에서도 무료예요</h2>
      <p class="small">추가 공제가 있을 때만 맡기는 편이 유리할 수 있어요. 다음 화면에서 함께 확인해요.</p>
    </section>`;
  return page("환급 조회 결과", body, button("to:check", `확인 필요 ${deductions.length}개 답하기 · 1분`));
}

const resultLabels = { reviewing: "보험사 심사 중", full: "전액 지급", partial: "일부 지급", denied: "지급 불가" };
const resultKinds = { reviewing: "info", full: "good", partial: "wait", denied: "off" };

function insure(state) {
  const total = settleInsurance(state.claims);
  const rows = clinics
    .map((clinic) => {
      const status = state.claims[clinic.id];
      const paid = paidAmount(clinic, status);
      const label = status === "partial" ? `일부 지급 ${formatWon(paid)}` : resultLabels[status];
      const visit = clinic.deadline ? ` · ${state.visitMonth} 진료` : "";
      const notes = [];
      if (status === "partial") notes.push("감액 사유: 보장 비율 70% (예시)");
      if (status === "denied") notes.push("사유: 보장 제외 (예시)");
      if (clinic.deadline) notes.push(`시효 D-${HOSPITAL_DEADLINE_DAYS}`);
      if (clinic.silson24) notes.push("실손24 연계 · 무료 직접 청구 가능");
      return `<li>
        <div class="card-head"><b class="card-title">${clinic.name}${visit}</b><b>${formatWon(clinic.expected)}</b></div>
        <p>${chip(label, resultKinds[status])} <span class="small">${notes.join(" · ")}</span></p>
        <label class="demo-select"><span>시연용 결과</span>
          <select data-clinic="${clinic.id}" aria-label="${clinic.name} 심사 결과">${Object.entries(resultLabels)
            .map(([value, text]) => `<option value="${value}" ${value === status ? "selected" : ""}>${text}</option>`)
            .join("")}</select></label>
      </li>`;
    })
    .join("");
  const note = total.pending
    ? `결정이 난 ${clinics.length - total.pending}곳만 정산했어요. 심사 중인 ${total.pending}곳의 이용료 ${formatWon(total.held)}은 결과가 나오면 다시 계산해요.`
    : "모든 결과가 나와서 정산을 마쳤어요.";
  const body = `
    <section class="card">
      <dl>
        ${row("신청 예상액", formatWon(total.expected))}
        ${row("먼저 낸 이용료 (10%)", formatWon(total.prepaid))}
      </dl>
      <dl class="tiles" aria-live="polite">
        <div><dt>받은 보험금</dt><dd>${formatWon(total.paid)}</dd></div>
        <div><dt>최종 이용료</dt><dd>${formatWon(total.fee)}</dd></div>
        <div class="good"><dt>자동 환불</dt><dd>${formatWon(total.refund)}</dd></div>
      </dl>
      <p class="small">${note} 이용료율 10%는 예시예요.</p>
    </section>
    <section class="card">
      <h2>병원·약국별 진행 ${clinics.length}곳</h2>
      <ul class="clinics">${rows}</ul>
    </section>
    <section class="card">
      <h2>보험금이 들어오면 바로 정산할까요?</h2>
      <p class="small">보험사 지급 알림을 연동하면 차액을 따로 요청하지 않아도 환불돼요. 제안 기능이에요.</p>
      ${button("payout-alert", state.payoutAlert ? "지급 알림을 연동했어요" : "지급 알림 연동하기", "secondary small-btn", `aria-pressed="${state.payoutAlert}"`)}
    </section>
    <section class="card">
      <h2>실손24 연계 병원·약국은 무료로 직접 청구할 수도 있어요</h2>
      <p class="small">서류 발급이 필요한 곳과 시효가 임박한 건을 맡길 때 도움이 돼요.</p>
    </section>`;
  return page("병원비 환급 신청 상세", body, button("home", "내 환급함으로", "secondary"));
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
      : "이 차이가 요건 확인, 신고서 작성, 환급액 변동 보상을 맡기는 값이에요.";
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
        ${row(`확인된 금액 ${formatWon(CONFIRMED)} × 5%`, `−${formatWon(confirmedFee)}`)}
        ${state.extra ? row(`추가 공제 ${formatWon(state.extra)} × 15%`, `−${formatWon(extraFee)}`) : ""}
        ${row("예상 이용료", `−${formatWon(fee)}`, "strong")}
      </dl>
      <p class="small">5%·15%는 이 시안이 제안하는 실험 요율이에요. 실제 삼쩜삼 요율이 아니에요.</p>
    </section>
    <section class="card">
      <h2>결제는 환급금이 들어온 뒤에</h2>
      <p class="small">환급액이 예상과 다르거나 납부로 바뀌면 안심환급 보상제로 최대 200만원까지 보상해요. 잘못된 정보를 입력한 경우는 제외돼요.</p>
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
  return page("환급 진행 상황", body, button("home", "내 환급함으로", "secondary"), { back: false });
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
      <dl>${row("자료로 확인된 금액", `${formatWon(CONFIRMED)} · 그대로`)}${lines}</dl>
      <p class="verdict wait">${state.rejected.rejectReason} 세무서의 결정 통지를 기준으로 알려드려요.</p>
    </section>
    <section class="card">
      <h2>이용료도 다시 계산했어요</h2>
      <dl>
        ${row(`확인된 금액 ${formatWon(CONFIRMED)} × 5%`, formatWon(confirmedFee))}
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
        ${row(state.taxStage === "paid" ? "결제 완료" : "지금 결제", formatWon(feeNow), "strong")}
        ${row("지방소득세 입금 후", formatWon(feeLater))}
        ${row("모두 끝나면 내 돈", formatWon(net), "strong brand")}
      </dl>
    </section>`;
  const paid = state.taxStage === "paid";
  return page(
    "환급금이 들어왔어요",
    body,
    paid ? button("home", "내 환급함으로", "secondary") : button("pay", `${formatWon(feeNow)} 결제하기`),
  );
}

const endings = {
  free: ["무료로 받는 길을 골랐어요", "홈택스에 로그인하면 환급 안내 대상인지 볼 수 있어요. 아무것도 신고되거나 결제되지 않았어요."],
  lookup: ["조회만 하고 끝냈어요", "아무것도 신고되거나 결제되지 않았어요."],
};

function end(state) {
  const [title, text] = endings[state.ending];
  return page(title, `<p class="end-text">${text}</p>`, button("home", "내 환급함으로") + button("restart", "처음부터 다시 보기", "secondary"), {
    back: false,
  });
}

export const screens = { start, hub, result, insure, check, compare, confirm, track, reason, settle, end };
