import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const directory = resolve(root, "docs/ajo-central");
const chapters = [
  ["product", "Product & screens", "01-product-plan.md"],
  ["architecture", "Architecture & data", "02-architecture-and-data.md"],
  ["decisions", "Decisions & permissions", "03-decisions-and-permissions.md"],
  ["roadmap", "Roadmap & acceptance", "04-roadmap-and-acceptance.md"],
  ["owner-controls", "Updated owner controls", "06-owner-controls-review.md"],
  ["approved-rules", "Approved remaining rules", "07-approved-rules.md"],
];

function inline(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\[([^\]]+)\]\((https:\/\/[^)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

function markdown(text) {
  const lines = text.trim().split("\n");
  const output = [];
  let list = "";
  let table = false;
  const closeList = () => {
    if (list) output.push(`</${list}>`);
    list = "";
  };
  const closeTable = () => {
    if (table) output.push("</tbody></table></div>");
    table = false;
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) {
      closeList();
      closeTable();
      continue;
    }
    if (line.startsWith("|")) {
      closeList();
      const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
      if (cells.every((cell) => /^[-: ]+$/.test(cell))) continue;
      if (!table) {
        output.push('<div class="table-scroll" tabindex="0" role="region" aria-label="Scrollable planning table"><table><thead><tr>');
        output.push(cells.map((cell) => `<th scope="col">${inline(cell)}</th>`).join(""));
        output.push("</tr></thead><tbody>");
        table = true;
      } else {
        output.push(`<tr>${cells.map((cell) => `<td>${inline(cell)}</td>`).join("")}</tr>`);
      }
      continue;
    }
    closeTable();
    const heading = line.match(/^(#{1,6}) (.+)$/);
    if (heading) {
      closeList();
      const level = Math.min(heading[1].length + 1, 6);
      output.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }
    const bullet = line.match(/^- (.+)$/);
    const ordered = line.match(/^\d+\. (.+)$/);
    if (bullet || ordered) {
      const next = bullet ? "ul" : "ol";
      if (list !== next) {
        closeList();
        output.push(`<${next}>`);
        list = next;
      }
      const value = (bullet || ordered)[1];
      output.push(`<li>${inline(value).replace(/^\[ \] /, '<span aria-label="Not complete">☐</span> ').replace(/^\[x\] /i, '<span aria-label="Confirmed">☑</span> ')}</li>`);
      continue;
    }
    closeList();
    output.push(`<p>${inline(line)}</p>`);
  }
  closeList();
  closeTable();
  return output.join("\n");
}

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="AJO CENTRAL design-first product plan, proposed architecture, decisions and eight-phase acceptance roadmap.">
<title>AJO CENTRAL — Planning & Design Review</title>
<style>
:root{color-scheme:light;--green:#1d4ed8;--ink:#172b4d;--muted:#526987;--line:#dce5f2;--cream:#ffffff}
*{box-sizing:border-box}body{margin:0;background:var(--cream);color:var(--ink);font:18px/1.65 system-ui,sans-serif}
a{color:var(--green);text-underline-offset:4px}a:focus-visible,button:focus-visible,[tabindex]:focus-visible{outline:3px solid #bd7800;outline-offset:4px}
.hero{background:var(--green);color:#fff;padding:54px max(24px,calc((100vw - 1160px)/2))}
.eyebrow{letter-spacing:.12em;font-size:14px;text-transform:uppercase;color:#dbeafe;font-weight:700}
h1{font-size:clamp(32px,5vw,56px);line-height:1.12;margin:14px 0} .hero p{max-width:760px;color:#eaf2ff}
.tag{display:inline-block;padding:6px 12px;border:1px solid #93b8ff;border-radius:7px;font-size:14px}
.summary{max-width:1208px;margin:28px auto;padding:0 24px;display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.summary div{background:#fff;border:1px solid var(--line);padding:20px;border-radius:12px}.summary b{display:block;font-size:22px}
nav{max-width:1160px;margin:0 auto 22px;display:flex;gap:10px;flex-wrap:wrap;padding:0 4px}nav a,button{display:inline-block;padding:12px 17px;border:1px solid var(--line);border-radius:8px;background:#fff;font:inherit;color:var(--green);cursor:pointer;text-decoration:none}
main{max-width:1160px;margin:auto}article{background:white;border:1px solid var(--line);border-radius:14px;padding:clamp(22px,4vw,48px);margin:0 0 24px;scroll-margin-top:20px}
h2{font-size:30px;line-height:1.25;color:var(--green);margin:0 0 26px}h3{margin-top:38px;font-size:24px;line-height:1.3;border-top:1px solid var(--line);padding-top:24px}h4{font-size:20px;margin-bottom:10px}p,li{max-width:88ch}
.table-scroll{overflow-x:auto;border:1px solid var(--line);border-radius:8px;margin:20px 0}table{width:100%;border-collapse:collapse;font-size:16px;line-height:1.55;min-width:640px}th{text-align:left;background:#edf4ff;color:var(--green);font-weight:700}th,td{padding:13px 15px;border-bottom:1px solid var(--line);vertical-align:top}td:first-child{font-weight:600}
li{padding:5px 0}code{background:#edf4ff;padding:2px 5px;border-radius:4px;font-size:.9em}footer{max-width:1160px;margin:30px auto 60px;padding:0 24px;color:var(--muted);font-size:16px}.warning{border-left:4px solid #9c6a15;padding:14px 18px;background:#fff7df;border-radius:4px}
@media(max-width:700px){.summary{grid-template-columns:1fr}.hero{padding:32px 22px}nav,main{margin-left:14px;margin-right:14px}nav a,nav button{width:100%;text-align:left}article{padding:22px 18px}h2{font-size:26px}h3{font-size:22px}}
@media print{body{font-size:10pt;background:white}.hero{padding:15px;color:#000;background:#fff}.hero p,.eyebrow{color:#000}.summary{display:none}nav{display:none}article{border:0;padding:0;break-before:page}h2,h3,h4{break-after:avoid}tr{break-inside:avoid}table{min-width:0;font-size:8pt}.table-scroll{overflow:visible}th,td{padding:5px}a{color:#000}footer{font-size:9pt}.tag{border-color:#555}}
</style></head><body>
<header class="hero"><div class="eyebrow">AJO CENTRAL · Smarter Ajo Management</div><h1>Plan clearly.<br>Design before building.</h1><p>A review package for the operator and owner: the product scope, all screen workflows, proposed data model, financial decisions and a verifiable path to a real application.</p><span class="tag">Planning & illustrative designs only</span></header>
<section class="summary" aria-label="Review summary"><div><b>18 application screens</b>Mobile and desktop counterparts, plus interface states.</div><div><b>Owner-controlled group rules</b>Confirmed choices and unresolved cases are kept separate.</div><div><b>8 build phases</b>Live implementation begins only after approval.</div></section>
<nav aria-label="Document chapters">${chapters.map(([id, label]) => `<a href="#${id}">${label}</a>`).join("")}<button onclick="window.print()">Print / Save as PDF</button></nav>
<main><article><h2>Start here</h2><p class="warning"><strong>No live financial operation has been built.</strong> The accompanying canvas uses illustrative records. Design interactions do not demonstrate real authentication, database persistence, concurrency safety, bank transfers or backups.</p><p>The listed business-policy decisions are now approved. Start with Approved remaining rules, which supersedes older open-policy wording. Sign-in is verified email and password only. Implementation, publishing and pushing to GitHub still need separate authorisation; approving these policies does not perform those actions.</p></article>
${chapters.map(([id, , file]) => `<article id="${id}">${markdown(readFileSync(resolve(directory, file), "utf8"))}</article>`).join("\n")}
</main><footer>AJO CENTRAL planning package · Currency: NGN · Default timezone: Africa/Lagos · Financial calculations and data protections remain proposed until implemented and tested.</footer>
</body></html>`;

writeFileSync(resolve(directory, "review.html"), html);
console.log("Built docs/ajo-central/review.html");
