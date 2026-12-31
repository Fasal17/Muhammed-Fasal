const $ = (s) => document.querySelector(s);
function cookie() {
  $("#cookie").textContent =
    "News login → allowed · Weather city → " +
    ($("#block").checked ? "blocked" : "allowed");
  $("#check").textContent = "";
}
$("#block").onchange = cookie;
cookie();
$("#first").onclick = () =>
  ($("#check").textContent = "Correct. The login is first-party.");
$("#third").onclick = () =>
  ($("#check").textContent = $("#block").checked
    ? "Try again. The embedded widget is third-party."
    : "Both are allowed. Try blocking third-party cookies.");
const stages = [
  "Sample · demo storefront response, no explicit cache policy.",
  "Observation · A missing policy alone does not establish exposure.",
  "Human review · Is this a public catalog or a private receipt? Confirm with the owner.",
  "Report · Document evidence and context. Recommend no-store for sensitive receipts, then verify.",
];
let i = 0;
$("#step").onclick = () => ($("#sample").textContent = stages[i++ % 4]);
$("#step").click();
function matrix() {
  const docs = ["Handbook", "Drafts", "Invoices"],
    allowed = docs.filter((d, j) => !j || j === $("#role").selectedIndex);
  $("tbody").innerHTML = docs
    .map(
      (d) =>
        "<tr><th>" +
        d +
        "</th><td>Yes</td><td>" +
        (allowed.includes(d) ? "Yes" : "No") +
        "</td></tr>",
    )
    .join("");
  $("#summary").textContent =
    "Previously all documents. Now readable: " + allowed.join(", ");
}
$("#role").onchange = matrix;
matrix();
const map = new Map(
  Object.entries({
    help: "Choose a command above. ↑ and ↓ recall history.",
    about: "./#about",
    projects: "./#projects",
    lab: "#privacy",
    quiz: "game.html",
    resume: "./#resume",
    clear: "",
  }),
);
const log = [],
  input = $("form input");
let cursor = 0;
function run(key) {
  log.push(key);
  cursor = log.length;
  input.value = "";
  const value = map.get(key);
  if (value && key !== "help") location.assign(value);
  else $("#answer").textContent = value ?? "Unknown command. Try help.";
}
for (const k of map.keys()) {
  const b = document.createElement("button");
  b.textContent = k;
  b.onclick = () => run(k);
  $("#commands").append(b);
}
$("form").onsubmit = (e) => {
  e.preventDefault();
  run(input.value.trim().toLowerCase());
};
input.onkeydown = (e) => {
  if (["ArrowUp", "ArrowDown"].includes(e.key)) {
    e.preventDefault();
    cursor = Math.max(
      0,
      Math.min(log.length, cursor + (e.key === "ArrowUp" ? -1 : 1)),
    );
    input.value = log[cursor] || "";
  }
};
