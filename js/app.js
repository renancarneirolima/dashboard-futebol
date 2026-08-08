/*Renderiza a tabela de classificação e a lista de jogos */

const els = {
  competitionSelect: document.getElementById("competition-select"),
  statusLed: document.getElementById("status-led"),
  statusText: document.getElementById("status-text"),
  standingsBody: document.getElementById("standings-body"),
  matchList: document.getElementById("match-list"),
  tabs: document.querySelectorAll(".tab"),
  footerMode: document.getElementById("footer-mode"),
};

let currentData = null;
let activeTab = "recent";

function setStatus(state, text) {
  els.statusLed.className = `status-led ${state === "live" ? "is-live" : state === "error" ? "is-error" : ""}`;
  els.statusText.textContent = text;
}

/* Marca as zonas de classificação (Libertadores / Sul-Americana / Rebaixamento) de acordo com o total de times, segue a convenção da tabela do Brasileirão.
 */
function zoneFor(position, total) {
  if (total < 10) return null;
  if (position <= 4) return "libertadores";
  if (position <= 6) return "sula";
  if (position > total - 4) return "rebaixamento";
  return null;
}

function renderStandings(standings) {
  els.standingsBody.innerHTML = "";

  if (!standings || standings.length === 0) {
    els.standingsBody.innerHTML = `
      <tr><td colspan="9" class="empty-state">
        Sem dados de classificação para esta competição no modo demonstração.
      </td></tr>`;
    return;
  }

  const total = standings.length;

  standings.forEach((row) => {
    const tr = document.createElement("tr");
    const zone = zoneFor(row.position, total);
    if (zone) tr.dataset.zone = zone;

    tr.innerHTML = `
      <td class="col-pos"><span class="pos-badge">${row.position}</span></td>
      <td class="col-team">${row.team}</td>
      <td>${row.points}</td>
      <td>${row.playedGames}</td>
      <td>${row.won}</td>
      <td>${row.draw}</td>
      <td>${row.lost}</td>
      <td>${row.goalDifference > 0 ? "+" : ""}${row.goalDifference}</td>
      <td class="col-form">—</td>
    `;
    els.standingsBody.appendChild(tr);
  });
}

function formatDate(isoDate) {
  const d = new Date(`${isoDate}T00:00:00`);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function renderMatches() {
  const matches = currentData?.[activeTab] ?? [];
  els.matchList.innerHTML = "";

  if (matches.length === 0) {
    els.matchList.innerHTML = `<li class="empty-state">Nenhum jogo para mostrar.</li>`;
    return;
  }

  matches.forEach((m) => {
    const li = document.createElement("li");
    li.className = "match-card";

    const scoreText =
      activeTab === "recent" && m.homeScore != null
        ? `${m.homeScore} — ${m.awayScore}`
        : "vs";

    li.innerHTML = `
      <span class="match-card__team">${m.home}</span>
      <span class="match-card__score">${scoreText}</span>
      <span class="match-card__team match-card__team--away">${m.away}</span>
      <span class="match-card__meta">${formatDate(m.date)}</span>
    `;
    els.matchList.appendChild(li);
  });
}

function bindTabs() {
  els.tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      els.tabs.forEach((t) => {
        t.classList.remove("is-active");
        t.setAttribute("aria-selected", "false");
      });
      tab.classList.add("is-active");
      tab.setAttribute("aria-selected", "true");
      activeTab = tab.dataset.tab;
      renderMatches();
    });
  });
}

async function loadCompetition(code) {
  setStatus("loading", "carregando…");
  try {
    currentData = await FootballAPI.getCompetitionData(code);
    renderStandings(currentData.standings);
    renderMatches();

    if (currentData.source === "api") {
      setStatus("live", "dados ao vivo");
      els.footerMode.textContent = "conectado à API";
    } else {
      setStatus("demo", "modo demonstração");
      els.footerMode.textContent = "modo demonstração — proxy indisponível no momento";
    }
  } catch (err) {
    console.error(err);
    setStatus("error", "erro ao carregar dados");
    renderStandings([]);
  }
}

function init() {
  bindTabs();
  els.competitionSelect.addEventListener("change", (e) => {
    loadCompetition(e.target.value);
  });
  loadCompetition(els.competitionSelect.value);
}

document.addEventListener("DOMContentLoaded", init);