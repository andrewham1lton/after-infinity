// Tells the studio's counter that a page was opened and when an App Store link is tapped,
// with the source the visitor arrived from (a bio link's ?src=, else the referring site).
// The source is remembered for this tab only, so a tap two pages in is still credited to
// where the visit began. Nothing identifies the visitor. The other end is worker.mjs.
(() => {
  const to = "https://count.afterinfinityapps.com/hit";
  const word = /^[a-z0-9-]{2,26}$/;
  let entry = null;
  try { entry = sessionStorage.getItem("entry"); } catch {}
  const first = !entry;
  if (first) {
    const asked = new URLSearchParams(location.search).get("src");
    let from = "";
    try { from = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : ""; } catch {}
    const host = from.split(".")[0];
    entry = asked && /^[a-z0-9-]{2,20}$/.test(asked) ? asked + "-bio" : from && from !== location.hostname && word.test(host) ? "web-" + host : "direct";
    try { sessionStorage.setItem("entry", entry); } catch {}
  }
  const send = (hit) => {
    const body = JSON.stringify({ ...hit, s: entry, p: location.pathname });
    try { if (navigator.sendBeacon(to, body)) return; } catch {}
    try { fetch(to, { method: "POST", body, keepalive: true, mode: "no-cors" }); } catch {}
  };
  send({ e: first ? "land" : "view" });
  document.addEventListener("click", (event) => {
    const link = event.target.closest && event.target.closest('a[href*="apps.apple.com"]');
    if (!link) return;
    const app = /\/id(\d+)/.exec(link.href);
    if (!app) return;
    let campaign = "";
    try { campaign = new URL(link.href).searchParams.get("ct") || ""; } catch {}
    send({ e: "store", a: app[1], c: /^[a-z0-9-]{1,30}$/.test(campaign) ? campaign : "" });
  }, true);
})();
