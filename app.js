const STATUS = { todo: "To do", in_progress: "In progress", client_review: "Client review", blocked: "Blocked", done: "Done" };
const RANK = { urgent: 0, high: 1, normal: 2, low: 3 };

// Order matters: an item goes into the first section that matches it.
const SECTIONS = [
  { key: "blocked", title: "Blocked", open: true, match: (i) => i.status === "blocked" },
  { key: "now", title: "Late or due today", open: true, match: (i, today) => i.status !== "done" && i.due <= today },
  { key: "review", title: "Waiting on client", open: true, match: (i) => i.status === "client_review" },
  { key: "upcoming", title: "Upcoming", open: false, match: (i) => i.status !== "done" },
  { key: "done", title: "Done", open: false, match: () => true },
];
// Screen order (different from matching order)
const DISPLAY = ["now", "blocked", "review", "upcoming", "done"];

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const shortDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);

function groupItems(items, today) {
  const groups = Object.fromEntries(SECTIONS.map((s) => [s.key, []]));
  items.forEach((i) => groups[SECTIONS.find((s) => s.match(i, today)).key].push(i));
  Object.values(groups).forEach((list) =>
    list.sort((a, b) => a.due.localeCompare(b.due) || RANK[a.priority] - RANK[b.priority]));
  return groups;
}

function dueLabel(item, today) {
  if (item.status === "done") return { text: shortDate(item.due), tone: "" };
  const diff = daysBetween(today, item.due);
  if (diff < 0) return { text: `${-diff}d late`, tone: "late" };
  if (diff === 0) return { text: "Due today", tone: "today" };
  return { text: shortDate(item.due), tone: "" };
}

function row(item, today, names) {
  const due = dueLabel(item, today);
  const owners = item.owners.map((o) => names[o] || o).join(", ");
  const priority = item.priority === "urgent" || item.priority === "high"
    ? `<span class="tag ${item.priority}">${item.priority}</span>`
    : `<span>${item.priority} priority</span>`;
  return `
    <li class="item ${due.tone}">
      <div>
        <p class="item-title">${esc(item.title)}</p>
        <p class="meta">${priority}<span>${STATUS[item.status]}</span><span>${esc(item.client)} · ${esc(item.brand)}</span><span>${esc(item.type)}</span><span>${esc(item.id)}</span></p>
      </div>
      <div class="side">
        <strong class="when">${due.text}</strong>
        <span>${esc(owners)}</span>
      </div>
    </li>`;
}

function card(key, label, list, note) {
  return `<button class="card ${key}" data-target="${key}">
    <span class="count">${list.length}</span><span>${label}</span><small>${note}</small></button>`;
}

function render(items, today, names) {
  const g = groupItems(items, today);
  const late = g.now.filter((i) => i.due < today).length;
  const blockedLate = g.blocked.filter((i) => i.due <= today).length;
  const reviewLate = g.now.filter((i) => i.status === "client_review").length;

  $("cards").innerHTML =
    card("now", "Late or today", g.now, `${late} late · ${g.now.length - late} today`) +
    card("blocked", "Blocked", g.blocked, `${blockedLate} already late or due`) +
    card("review", "Waiting on client", g.review, `+${reviewLate} more in late/today`);

  const LIMIT = 10;
  const rows = (list) => list.map((i) => row(i, today, names)).join("");

  $("sections").innerHTML = DISPLAY.map((key) => {
    const s = SECTIONS.find((x) => x.key === key);
    const list = g[key];
    const rest = list.length - LIMIT;
    const more = rest > 0
      ? `<details class="more"><summary>Show ${rest} more</summary><ul>${rows(list.slice(LIMIT))}</ul></details>`
      : "";
    return `<details class="section" id="${key}" ${s.open ? "open" : ""}>
      <summary>${s.title} <span>${list.length}</span></summary>
      <ul>${rows(list.slice(0, LIMIT)) || '<li class="none">Nothing here.</li>'}</ul>${more}
    </details>`;
  }).join("");

  if (!items.length) {
    $("cards").innerHTML = "";
    $("sections").innerHTML = '<p class="empty">No work to show. Add work items or clear the filters.</p>';
  }
}

async function load(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Could not load ${path}`);
  return res.json();
}

async function main() {
  const [{ today, items: raw }, { people }] = await Promise.all([
    load("data/work-items.json"),
    load("data/people-and-clients.json"),
  ]);
  const names = Object.fromEntries(people.map((p) => [p.initials, p.name]));

  // Preview states: ?data=empty or ?data=5x
  const mode = new URLSearchParams(location.search).get("data");
  let items = raw;
  if (mode === "empty") items = [];
  if (mode === "5x") {
    items = [1, 2, 3, 4, 5].flatMap((n) => raw.map((i) => ({ ...i, id: `${i.id}-${n}` })));
  }
  const clients = [...new Set(items.map((i) => i.client))];

  $("client-links").innerHTML = clients.map((c) => `<a class="nav-link" href="#">${esc(c)}</a>`).join("");
  $("client").innerHTML += clients.map((c) => `<option>${esc(c)}</option>`).join("");
  $("owner").innerHTML += people.map((p) => `<option value="${esc(p.initials)}">${esc(p.name)}</option>`).join("");

  function update() {
    const client = $("client").value;
    const owner = $("owner").value;
    const shown = items.filter((i) =>
      (!client || i.client === client) && (!owner || i.owners.includes(owner)));
    const total = shown.length === items.length
      ? `${items.length} items across ${clients.length} clients`
      : `${shown.length} of ${items.length} items`;
    $("subtitle").textContent = `${shortDate(today)} · ${total}`;
    render(shown, today, names);
  }

  $("client").addEventListener("change", update);
  $("owner").addEventListener("change", update);
  $("clear").addEventListener("click", () => {
    $("client").value = "";
    $("owner").value = "";
    update();
  });
  $("client-links").addEventListener("click", (e) => {
    const link = e.target.closest("a");
    if (!link) return;
    e.preventDefault();
    $("client").value = link.textContent;
    update();
  });
  update();

  $("cards").addEventListener("click", (e) => {
    const button = e.target.closest("[data-target]");
    if (!button) return;
    const section = $(button.dataset.target);
    section.open = true;
    section.scrollIntoView({ behavior: "smooth" });
  });
}

main().catch((err) => { $("sections").textContent = err.message; });