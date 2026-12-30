/* 문서 표시, 파일 내보내기, 버전 비교에 쓰는 순수 함수 */

export const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

/* 본문 안에서 쓸 수 있는 간단한 표시: 목록, 번호, 굵게, 표, 작은 제목 */
export function markdown(text) {
  const inline = (v) =>
    esc(v)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  const lines = text.replace(/\r/g, "").split("\n");
  const out = [];
  let list = "";
  const closeList = () => {
    if (list) out.push(`</${list}>`);
    list = "";
  };
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    const li = lines[i].match(/^(\s*)([-*•]|\d+[.)])\s+(.*)$/);
    if (li) {
      const kind = /\d/.test(li[2]) ? "ol" : "ul";
      if (list !== kind) {
        closeList();
        out.push(`<${kind}>`);
        list = kind;
      }
      const depth = Math.min(
        3,
        Math.floor(li[1].replace(/\t/g, "  ").length / 2),
      );
      const value = kind === "ol" ? ` value="${parseInt(li[2], 10)}"` : "";
      const pair = li[3].match(/^([^:：]{1,14})[:：]\s+(.+)$/);
      out.push(
        `<li class="depth-${depth}"${value}>${pair ? `<b class="key">${inline(pair[1])}</b> ${inline(pair[2])}` : inline(li[3])}</li>`,
      );
      continue;
    }
    closeList();
    if (!t) continue;
    if (/^#{1,6}\s+/.test(t))
      out.push(`<p class="minor">${inline(t.replace(/^#+\s+/, ""))}</p>`);
    else if (/^([-*_])\1{2,}$/.test(t)) out.push("<hr>");
    else if (
      t.startsWith("|") &&
      /^\|[\s:|-]+\|?$/.test((lines[i + 1] || "").trim())
    ) {
      const cells = (v) =>
        v
          .trim()
          .replace(/^\||\|$/g, "")
          .split("|")
          .map((c) => inline(c.trim()));
      const head = cells(t)
        .map((c) => `<th scope="col">${c}</th>`)
        .join("");
      const body = [];
      i++;
      while ((lines[i + 1] || "").trim().startsWith("|"))
        body.push(
          `<tr>${cells(lines[++i])
            .map((c) => `<td>${c}</td>`)
            .join("")}</tr>`,
        );
      out.push(
        `<div class="scroll" tabindex="0" role="group" aria-label="표"><table><thead><tr>${head}</tr></thead><tbody>${body.join("")}</tbody></table></div>`,
      );
    } else out.push(`<p>${inline(t)}</p>`);
  }
  closeList();
  return out.join("");
}

/* 요구 번호는 순서로 정한다. 줄을 끼워 넣어도 연결은 그대로 남는다. */
export function numbers(request) {
  const map = new Map();
  for (const r of request) map.set(r.id, map.size + 1);
  return map;
}
export const refList = (refs, map) =>
  refs
    .filter((id) => map.has(id))
    .map((id) => map.get(id))
    .sort((a, b) => a - b);
const refText = (refs, map) => {
  const list = refList(refs, map);
  return list.length ? ` (요구 ${list.join(", ")})` : "";
};

export function toLines(part, v) {
  const map = numbers(v.request);
  if (part === "request") return v.request.map((r) => r.text);
  if (part === "spec")
    return v.spec.flatMap((s) => [
      "#".repeat(s.level) + " " + s.title + refText(s.refs, map),
      ...s.body.split("\n").filter((l) => l.trim()),
    ]);
  return v.tests.map(
    (t) =>
      `[${t.result}] ${t.item}${refText(t.refs, map)}${t.expect ? " → " + t.expect : ""}${t.memo ? " / 메모: " + t.memo : ""}`,
  );
}

export function exportText(name, label, v, { withRequest, withTests }) {
  const map = numbers(v.request);
  const cell = (s) => s.replace(/\s*\n\s*/g, " ").replace(/\|/g, "\\|") || " ";
  const parts = [`# ${name} 명세서`, label];
  if (withRequest)
    parts.push(
      "## 요구사항 원문",
      v.request.map((r, i) => `${i + 1}. ${r.text}`).join("\n"),
    );
  for (const s of v.spec) {
    parts.push("#".repeat(s.level + 1) + " " + s.title + refText(s.refs, map));
    if (s.body.trim()) parts.push(s.body.trim());
  }
  if (withTests)
    parts.push(
      "## 검수표",
      [
        "| 번호 | 확인할 항목 | 기대 결과 | 결과 | 요구 | 메모 |",
        "|---|---|---|---|---|---|",
        ...v.tests.map(
          (t, i) =>
            `| ${i + 1} | ${cell(t.item)} | ${cell(t.expect)} | ${t.result} | ${refList(t.refs, map).join(", ") || " "} | ${cell(t.memo)} |`,
        ),
      ].join("\n"),
    );
  return parts.join("\n\n") + "\n";
}

/* 가장 긴 공통 부분을 기준으로 [표시, 값] 목록을 만든다. */
function lcsDiff(a, b) {
  if (a.length * b.length > 2000000)
    return [...a.map((s) => ["-", s]), ...b.map((s) => ["+", s])];
  const w = b.length + 1;
  const lcs = new Uint16Array((a.length + 1) * w);
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      lcs[i * w + j] =
        a[i] === b[j]
          ? lcs[(i + 1) * w + j + 1] + 1
          : Math.max(lcs[(i + 1) * w + j], lcs[i * w + j + 1]);
  const out = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      out.push([" ", a[i++]]);
      j++;
    } else if (
      j >= b.length ||
      (i < a.length && lcs[(i + 1) * w + j] >= lcs[i * w + j + 1])
    )
      out.push(["-", a[i++]]);
    else out.push(["+", b[j++]]);
  }
  return out;
}

/* 줄 단위로 비교하고, 바로 이어진 삭제와 추가는 낱말 단위로 한 번 더 비교한다.
   결과: [{mark, parts: [[바뀜, 글]]}] 또는 {mark: "…"} */
export function compare(before, after) {
  const all = lcsDiff(before, after);
  if (all.every(([m]) => m === " ")) return [];
  const rows = [];
  for (let i = 0; i < all.length;) {
    if (all[i][0] === " ") {
      rows.push({ mark: " ", parts: [[false, all[i++][1]]] });
      continue;
    }
    const del = [];
    const add = [];
    while (i < all.length && all[i][0] !== " ")
      (all[i][0] === "-" ? del : add).push(all[i++][1]);
    const left = del.map((s) => ({ mark: "-", parts: [[true, s]] }));
    const right = add.map((s) => ({ mark: "+", parts: [[true, s]] }));
    const taken = new Set();
    del.forEach((s, d) => {
      const words = s.split(/(\s+)/);
      let best = null;
      add.forEach((t, k) => {
        if (taken.has(k)) return;
        const parts = lcsDiff(words, t.split(/(\s+)/));
        const kept = parts.filter(([m, v]) => m === " " && v.trim()).length;
        const score =
          kept / Math.max(1, parts.filter(([, v]) => v.trim()).length);
        if (score >= 0.35 && (!best || score > best.score))
          best = { k, parts, score };
      });
      if (!best) return;
      taken.add(best.k);
      left[d].parts = best.parts
        .filter(([m]) => m !== "+")
        .map(([m, v]) => [m === "-", v]);
      right[best.k].parts = best.parts
        .filter(([m]) => m !== "-")
        .map(([m, v]) => [m === "+", v]);
    });
    rows.push(...left, ...right);
  }
  const near = new Set();
  rows.forEach(
    (r, i) => r.mark !== " " && [-1, 0, 1].forEach((k) => near.add(i + k)),
  );
  const out = [];
  rows.forEach((r, i) => {
    if (near.has(i)) out.push(r);
    else if (out.at(-1)?.mark !== "…") out.push({ mark: "…" });
  });
  return out;
}
