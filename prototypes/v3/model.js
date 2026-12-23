// 화면에 쓰는 계산만 모았습니다. 금액과 이용료율은 모두 예시입니다.
export const CONFIRMED = 112000;
export const CONFIRMED_RATE = 0.05;
export const EXTRA_RATE = 0.15;

export const deductions = [
  {
    id: "parents",
    name: "부모님 부양가족 공제",
    amount: 54000,
    rejectReason: "형제자매가 같은 해에 부모님을 먼저 공제받았어요.",
    questions: [
      { id: "age", text: "부모님이 만 60세 이상인가요?", pass: "yes" },
      {
        id: "income",
        text: "부모님의 연간 소득금액이 100만원 이하인가요?",
        hint: "근로소득만 있다면 총급여 500만원 이하예요.",
        pass: "yes",
        allowUnknown: true,
      },
      {
        id: "sibling",
        text: "형제자매가 같은 해에 부모님을 이미 공제받았나요?",
        pass: "no",
        allowUnknown: true,
      },
    ],
  },
  {
    id: "rent",
    name: "월세 세액공제",
    amount: 32000,
    rejectReason: "그해 12월 31일 기준 무주택 세대가 아니었어요.",
    questions: [
      { id: "noHome", text: "그해 12월 31일 기준 무주택 세대였나요?", pass: "yes" },
    ],
  },
];

/** 공제 한 건의 답을 보고 passed, excluded, needsDocs, open 중 하나를 돌려줍니다. */
export function judge(deduction, answers) {
  const given = deduction.questions.map((q) => [q, answers[q.id]]);
  if (given.some(([q, a]) => a && a !== "unknown" && a !== q.pass)) return "excluded";
  if (given.some(([, a]) => !a)) return "open";
  if (given.some(([, a]) => a === "unknown")) return "needsDocs";
  return "passed";
}

/** 확인된 금액에는 5%, 추가로 찾은 금액에는 15%를 적용합니다(제안 요율). */
export function calculateFee(extra) {
  const confirmedFee = Math.round(CONFIRMED * CONFIRMED_RATE);
  const extraFee = Math.round(extra * EXTRA_RATE);
  const refund = CONFIRMED + extra;
  const fee = confirmedFee + extraFee;
  return { refund, confirmedFee, extraFee, fee, net: refund - fee };
}

const toTen = (value) => Math.round(value / 10) * 10;

/** 소득세(10/11)와 지방소득세(1/11)가 따로 입금되는 상황을 10원 단위로 나눕니다. */
export function splitDeposit(refund, fee) {
  const national = toTen((refund * 10) / 11);
  const feeNow = toTen((fee * 10) / 11);
  return { national, local: refund - national, feeNow, feeLater: fee - feeNow };
}

/** 말일을 넘기면 그달 말일로 맞춥니다. */
export function addMonths(date, months) {
  const first = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return new Date(first.getFullYear(), first.getMonth(), Math.min(date.getDate(), lastDay));
}

export function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

// 병원비: 신청 예상액의 10%를 먼저 내고, 실제 지급액 기준으로 정산합니다(예시 요율).
export const INSURANCE_RATE = 0.1;
export const HOSPITAL_DEADLINE_DAYS = 41;

export const clinics = [
  { id: "internal", name: "OO내과", expected: 84000, result: "reviewing", deadline: true },
  { id: "ortho", name: "OO정형외과 · 도수치료", expected: 160000, result: "partial" },
  { id: "dental", name: "OO치과 · 스케일링", expected: 45000, result: "denied" },
  { id: "pharmacy", name: "OO약국 · 처방", expected: 23000, result: "full", silson24: true },
];

const PAID_SHARE = { full: 1, partial: 0.7, denied: 0 };

/** 심사가 끝났으면 받은 보험금을, 심사 중이면 null을 돌려줍니다. */
export function paidAmount(clinic, result) {
  return result === "reviewing" ? null : Math.round(clinic.expected * PAID_SHARE[result]);
}

/** 결정이 난 곳만 정산하고, 심사 중인 곳의 이용료는 결과가 나올 때까지 남겨 둡니다. */
export function settleInsurance(results) {
  const fee = (amount) => Math.round(amount * INSURANCE_RATE);
  const expected = clinics.reduce((sum, clinic) => sum + clinic.expected, 0);
  let paid = 0;
  let held = 0;
  let pending = 0;
  for (const clinic of clinics) {
    const amount = paidAmount(clinic, results[clinic.id]);
    if (amount === null) {
      held += fee(clinic.expected);
      pending += 1;
    } else {
      paid += amount;
    }
  }
  const prepaid = fee(expected);
  return { expected, prepaid, paid, fee: fee(paid), held, pending, refund: prepaid - fee(paid) - held };
}

export const freeFinds = { government: 46300, points: 21500 };
