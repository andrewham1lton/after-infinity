// Tells the studio's counter that a page was opened and when an App Store or Google Play link is tapped,
// with the source the visitor arrived from (a bio link's ?src=, else the referring site).
// Nothing is stored on the visitor's device and nothing identifies them: a bio link's
// source travels in the address instead, added here to every link that stays on the site,
// so a tap two pages in is still credited to where the visit began. The other end is worker.mjs.
(() => {
  const to = "https://count.afterinfinityapps.com/hit";
  const params = new URLSearchParams(location.search);
  const asked = params.get("src");
  let from = "", via = "";
  try {
    const parent = new URL(document.referrer);
    from = parent.hostname.replace(/^www\./, "");
    // Only these two on-site transitions. Campaign tags still take priority.
    if (parent.origin === location.origin) {
      const guide = "/simmer-down/ademhalingsoefeningen.html";
      if (parent.pathname === "/simmer-down/nl/" && location.pathname === guide) via = "site-nl-landing";
      if (parent.pathname === guide && location.pathname === "/simmer-down/breathing-timer.html") via = "site-nl-guide";
    }
    if (parent.origin === location.origin && location.pathname === "/team-building-planner/") {
      if (parent.pathname === "/team-building-planner/30-minute-staff-meeting/") via = "site-agenda";
      if (parent.pathname === "/team-building-planner/printable-office-mystery/") via = "site-mystery";
    }
  } catch {}
  const inside = from === location.hostname, host = from.split(".")[0];
  // Search can index a shared bio URL. Do not propagate an obsolete social tag.
  const bio = !["google","bing","duckduckgo","yahoo","ecosia","baidu","yandex"].includes(host)
    && asked && /^[a-z0-9-]{2,20}$/.test(asked) ? asked : "";
  // Exact assistant domains only. General search, social and first-label
  // lookalikes cannot identify which assistant, if any, sent a visitor.
  const assistants = new Map([
    ["chatgpt.com", "chatgpt"], ["chat.openai.com", "chatgpt"],
    ["claude.ai", "claude"], ["gemini.google.com", "gemini"],
    ["perplexity.ai", "perplexity"], ["copilot.microsoft.com", "copilot"],
    ["grok.com", "grok"], ["chat.deepseek.com", "deepseek"],
    ["meta.ai", "meta-ai"], ["chat.mistral.ai", "mistral"],
    ["you.com", "you"], ["poe.com", "poe"], ["chat.qwen.ai", "qwen"]
  ]);
  const assistant = assistants.get(from);
  // A shared URL can retain a tag. Count separately, without copying it.
  const tags = params.getAll("utm_source");
  const tag = !document.referrer && tags.length === 1 && assistants.get(tags[0].toLowerCase().replace(/^www\./, ""));
  const reserved = new Set(assistants.values());
  const generic = from && /^[a-z0-9-]{2,26}$/.test(host) ? "web-" + (reserved.has(host) ? "other" : host) : "direct";
  const source = bio ? bio + "-bio" : inside ? via || "site" :
    assistant ? "web-" + assistant : tag ? "tag-" + tag : generic;
  if (bio) {
    for (const link of document.querySelectorAll("a[href]")) {
      try {
        const next = new URL(link.href);
        if (next.hostname !== location.hostname || next.searchParams.has("src")) continue;
        next.searchParams.set("src", bio);
        link.href = next.href;
      } catch {}
    }
  }
  const send = (hit, path = location.pathname) => {
    const body = JSON.stringify({ ...hit, s: source, p: path });
    try { if (navigator.sendBeacon(to, body)) return; } catch {}
    try { fetch(to, { method: "POST", body, keepalive: true, mode: "no-cors" }); } catch {}
  };
  send({ e: inside ? "view" : "land" });
  if (location.pathname.replace(/index\.html$/, "") === "/team-building-planner/") {
    const milestones = new Set(["plan","sample","solve","print"]);
    document.addEventListener("planner-step", ({detail}) => {
      if (milestones.delete(detail)) send({ e: detail });
    });
  }
  document.addEventListener("click", (event) => {
    const link = event.target.closest && event.target.closest('a[href*="apps.apple.com"], a[data-app], a[data-etsy]');
    if (!link) return;
    // This is the selected tile, not proof that the visitor watched that film.
    const film = link.dataset?.film;
    const placement = /^[a-z0-9-]{1,64}$/.test(film || "") ? "/films/" + film + "/" : location.pathname;
    if (link.dataset?.etsy) return send({ e: "store", a: link.dataset.etsy, c: "etsy" }, placement);
    // A Play tap goes in under the same app, with "play" for its campaign: the Worker needs no change.
    if (link.dataset && link.dataset.app) return send({ e: "store", a: link.dataset.app, c: "play" }, placement);
    const app = /\/id(\d+)/.exec(link.href);
    if (!app) return;
    let campaign = "";
    try { campaign = new URL(link.href).searchParams.get("ct") || ""; } catch {}
    send({ e: "store", a: app[1], c: /^[a-z0-9-]{1,30}$/.test(campaign) ? campaign : "" }, placement);
  }, true);
})();
