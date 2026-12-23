import { formatWon } from "../../src/format.js";
import { summarizeRefund } from "./refund.js";

// 화면 확인용 예시 값입니다. 실제 서비스의 금액이나 요율이 아닙니다.
const FEE_RATE = 0.15;
const items = [
  { year: 2025, amount: 75500, selected: true },
  { year: 2024, amount: 63700, selected: true },
  { year: 2023, amount: 48200, selected: true },
];

const $ = (id) => document.getElementById(id);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let countFrame = 0;

function countUp(target, duration) {
  cancelAnimationFrame(countFrame);
  if (reducedMotion.matches) {
    $("amount").textContent = formatWon(target);
    return;
  }
  const start = performance.now();
  const step = (now) => {
    const progress = Math.min(Math.max((now - start) / duration, 0), 1);
    $("amount").textContent = formatWon(target * (1 - (1 - progress) ** 3));
    if (progress < 1) countFrame = requestAnimationFrame(step);
  };
  countFrame = requestAnimationFrame(step);
}

function renderTotals() {
  const { refund, fee, net } = summarizeRefund(items, FEE_RATE);
  $("refund").textContent = formatWon(refund);
  $("fee-label").textContent = `이용료 (예시 ${FEE_RATE * 100}%)`;
  $("fee").textContent = fee > 0 ? `-${formatWon(fee)}` : formatWon(0);
  $("net").textContent = formatWon(net);
  $("apply").disabled = net === 0;
  $("done").textContent = "";
  return net;
}

function renderItems() {
  for (const item of items) {
    const row = document.createElement("li");
    const label = document.createElement("label");
    const input = document.createElement("input");
    const name = document.createElement("span");
    const value = document.createElement("span");
    input.type = "checkbox";
    input.checked = item.selected;
    name.textContent = `${item.year}년 소득`;
    value.textContent = formatWon(item.amount);
    value.className = "value";
    input.addEventListener("change", () => {
      item.selected = input.checked;
      countUp(renderTotals(), 350);
    });
    label.append(input, name, value);
    row.append(label);
    $("items").append(row);
  }
}

$("print").addEventListener("click", () => {
  document.body.classList.add("printed");
  $("headline").textContent = "내 통장에 들어올 돈";
  $("sub").textContent = "이용료를 이미 뺀 예상 금액이에요.";
  $("amount").hidden = false;
  $("receipt").inert = false;
  $("print").textContent = "영수증이 나왔어요";
  $("print").disabled = true;
  countUp(renderTotals(), 1700);
});

$("apply").addEventListener("click", () => {
  $("done").textContent = "시안은 여기까지예요. 실제로 신청되지 않아요.";
});

renderItems();
renderTotals();
