var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// index.ts
var PHP_UPSTREAM = "https://csdltau.cangvuhaiphong.gov.vn/pages/ship_plan.aspx";
var USER_AGENT = "Mozilla/5.0 (compatible; VietnamPortIntelligence/1.0)";
var UPSTREAM_TIMEOUT_MS = 15e3;
var APP_TIMEOUT_MS = 7e4;
var MAX_PAGE_BYTES = 3e6;
function decodeHtmlEntities(value) {
  return value.replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&#x27;", "'").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
}
__name(decodeHtmlEntities, "decodeHtmlEntities");
function readTagAttributes(tag) {
  const attrs = {};
  const attrRegex = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match;
  while ((match = attrRegex.exec(tag)) !== null) {
    const key = match[1].toLowerCase();
    const raw = match[2] ?? match[3] ?? match[4] ?? "";
    attrs[key] = decodeHtmlEntities(raw);
  }
  return attrs;
}
__name(readTagAttributes, "readTagAttributes");
function extractHiddenInputs(html) {
  const fields = {};
  const inputRegex = /<input\b[^>]*>/gi;
  let match;
  while ((match = inputRegex.exec(html)) !== null) {
    const attrs = readTagAttributes(match[0]);
    if (attrs.type?.toLowerCase() === "hidden" && attrs.name) {
      fields[attrs.name] = attrs.value ?? "";
    }
  }
  return fields;
}
__name(extractHiddenInputs, "extractHiddenInputs");
function parseHcmInputDate(html) {
  const inputRegex = /<input\b[^>]*>/gi;
  let match;
  let dmyFallback = null;
  while ((match = inputRegex.exec(html)) !== null) {
    const attrs = readTagAttributes(match[0]);
    const id = attrs.id?.trim();
    const val = attrs.value?.trim() ?? "";
    if (id === "ctl22_txtDate" && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
      return val;
    }
    if (id === "ctl22_txtDate_dateInput") {
      const m = val.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
      if (m) dmyFallback = `${m[3]}-${m[2]}-${m[1]}`;
    }
  }
  return dmyFallback;
}
__name(parseHcmInputDate, "parseHcmInputDate");
function formatError(err) {
  if (err && typeof err === "object") {
    const name = "name" in err && typeof err.name === "string" ? err.name : "";
    const message = "message" in err && typeof err.message === "string" ? err.message : "";
    if (name === "TimeoutError" || name === "AbortError" || /\btimed?\s*out\b/i.test(message)) {
      return "TimeoutError";
    }
    return (message || name || "Fetch failed").slice(0, 180);
  }
  return String(err ?? "Fetch failed").slice(0, 180);
}
__name(formatError, "formatError");
function dayOffset(day, today) {
  return Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 864e5);
}
__name(dayOffset, "dayOffset");
async function readResponseTextCapped(response) {
  if (!response.body) return await response.text();
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_PAGE_BYTES) throw new Error("Source too large");
      chunks.push(value);
    }
  } finally {
    try {
      await reader.cancel();
    } catch {
    }
  }
  const merged = new Uint8Array(total);
  let pos = 0;
  for (const chunk of chunks) {
    merged.set(chunk, pos);
    pos += chunk.byteLength;
  }
  return new TextDecoder("utf-8").decode(merged);
}
__name(readResponseTextCapped, "readResponseTextCapped");
async function fetchUpstreamTextWithRetry(url, init, retries = 1) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, {
        ...init,
        headers: {
          "User-Agent": USER_AGENT,
          ...init.headers ?? {}
        },
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
      });
      if (!response.ok) {
        const statusErr = new Error(`HTTP ${response.status}`);
        if (response.status >= 500 && attempt < retries) {
          lastError = statusErr;
          await new Promise((resolve) => setTimeout(resolve, 500));
          continue;
        }
        throw statusErr;
      }
      return await readResponseTextCapped(response);
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}
__name(fetchUpstreamTextWithRetry, "fetchUpstreamTextWithRetry");
async function encodePayload(payload) {
  const json = JSON.stringify(payload);
  if (typeof CompressionStream === "function") {
    const stream = new Blob([json]).stream().pipeThrough(new CompressionStream("gzip"));
    const buffer = await new Response(stream).arrayBuffer();
    return { body: new Uint8Array(buffer), contentEncoding: "gzip" };
  }
  return { body: json };
}
__name(encodePayload, "encodePayload");
async function callAppGet(origin, path, secret) {
  const endpoint = new URL(path, origin);
  const response = await fetch(endpoint, {
    method: "GET",
    headers: { Authorization: `Bearer ${secret}` },
    redirect: "manual",
    signal: AbortSignal.timeout(APP_TIMEOUT_MS)
  });
  if (!response.ok) {
    throw new Error(`${path} returned HTTP ${response.status}`);
  }
  return await response.json();
}
__name(callAppGet, "callAppGet");
async function callAppPostPayload(origin, path, secret, payload) {
  const endpoint = new URL(path, origin);
  const encoded = await encodePayload(payload);
  const headers = {
    Authorization: `Bearer ${secret}`,
    "Content-Type": "application/json"
  };
  if (encoded.contentEncoding) {
    headers["Content-Encoding"] = encoded.contentEncoding;
  }
  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: encoded.body,
    redirect: "manual",
    signal: AbortSignal.timeout(APP_TIMEOUT_MS)
  });
  if (!response.ok) {
    throw new Error(`${path} returned HTTP ${response.status}`);
  }
  return await response.json();
}
__name(callAppPostPayload, "callAppPostPayload");
function assertCronStatus(jobName, data) {
  if (!data || typeof data !== "object" || !("status" in data)) {
    throw new Error(`${jobName} returned an invalid response`);
  }
  const status = String(data.status);
  if (!["success", "skipped"].includes(status)) {
    throw new Error(`${jobName} returned status=${status}`);
  }
  return status;
}
__name(assertCronStatus, "assertCronStatus");
async function runDirectJob(origin, secret, jobName, path) {
  const data = await callAppGet(origin, path, secret);
  return assertCronStatus(jobName, data);
}
__name(runDirectJob, "runDirectJob");
async function runPhpEdgeJob(origin, secret) {
  const probe = await callAppGet(
    origin,
    "/api/cron/php-vessel-plans?probe=1",
    secret
  );
  if (!probe || typeof probe !== "object" || probe.due !== true) {
    return "skipped";
  }
  const pages = [];
  const fetchErrors = [];
  await Promise.all(
    probe.days.map(async (day) => {
      const url = new URL(PHP_UPSTREAM);
      url.searchParams.set("d", String(dayOffset(day, probe.today)));
      try {
        const html = await fetchUpstreamTextWithRetry(url.toString(), {
          method: "GET",
          headers: { "Cache-Control": "no-cache" },
          redirect: "manual"
        });
        pages.push({ day, html });
      } catch (err) {
        fetchErrors.push({ day, error: formatError(err) });
      }
    })
  );
  const dayOrder = new Map(probe.days.map((d, i) => [d, i]));
  pages.sort((a, b) => (dayOrder.get(a.day) ?? 0) - (dayOrder.get(b.day) ?? 0));
  fetchErrors.sort((a, b) => (dayOrder.get(a.day) ?? 0) - (dayOrder.get(b.day) ?? 0));
  const data = await callAppPostPayload(origin, "/api/cron/php-vessel-plans", secret, {
    pages,
    fetchErrors
  });
  return assertCronStatus("php", data);
}
__name(runPhpEdgeJob, "runPhpEdgeJob");
async function runGmdEdgeJob(origin, secret) {
  const probe = await callAppGet(
    origin,
    "/api/cron/gmd-vessel-plans?probe=1",
    secret
  );
  if (!probe || typeof probe !== "object" || probe.due !== true) {
    return "skipped";
  }
  const pages = [];
  const fetchErrors = [];
  let initHtml;
  try {
    initHtml = await fetchUpstreamTextWithRetry(probe.sourceUrl, { method: "GET" });
  } catch (err) {
    const reason = formatError(err);
    for (const day of probe.days) {
      fetchErrors.push({ day, error: reason });
    }
    const data2 = await callAppPostPayload(origin, "/api/cron/gmd-vessel-plans", secret, {
      pages,
      fetchErrors
    });
    return assertCronStatus("gmd", data2);
  }
  const initDate = parseHcmInputDate(initHtml);
  const hiddenFields = extractHiddenInputs(initHtml);
  await Promise.all(
    probe.days.map(async (day) => {
      if (initDate === day) {
        pages.push({ day, html: initHtml });
        return;
      }
      const [y, m, d] = day.split("-");
      const dmy = `${d}/${m}/${y}`;
      const form = new URLSearchParams();
      for (const [k, v] of Object.entries(hiddenFields)) {
        form.set(k, v);
      }
      form.set("ctl22$txtDate", day);
      form.set("ctl22$txtDate$dateInput", dmy);
      form.set(
        "ctl22_txtDate_dateInput_ClientState",
        JSON.stringify({
          enabled: true,
          emptyMessage: "",
          validationText: `${day}-00-00-00`,
          valueAsString: `${day}-00-00-00`,
          minDateStr: "1980-01-01-00-00-00",
          maxDateStr: "2099-12-30-00-00-00",
          lastSetTextBoxValue: dmy
        })
      );
      form.set("ctl22$btnSearch", "T\xECm ki\u1EBFm");
      try {
        const html = await fetchUpstreamTextWithRetry(probe.sourceUrl, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: form.toString()
        });
        pages.push({ day, html });
      } catch (err) {
        fetchErrors.push({ day, error: formatError(err) });
      }
    })
  );
  pages.sort((a, b) => a.day.localeCompare(b.day));
  fetchErrors.sort((a, b) => a.day.localeCompare(b.day));
  const data = await callAppPostPayload(origin, "/api/cron/gmd-vessel-plans", secret, {
    pages,
    fetchErrors
  });
  return assertCronStatus("gmd", data);
}
__name(runGmdEdgeJob, "runGmdEdgeJob");
var worker = {
  async scheduled(_controller, env) {
    if (!env.APP_URL || !env.CRON_SECRET) {
      throw new Error("Missing APP_URL or CRON_SECRET");
    }
    const base = new URL(env.APP_URL);
    if (base.protocol !== "https:" || base.username || base.password) {
      throw new Error("APP_URL must be an HTTPS origin");
    }
    const jobs = [
      { name: "php", run: /* @__PURE__ */ __name(() => runPhpEdgeJob(base.origin, env.CRON_SECRET), "run") },
      { name: "gmd", run: /* @__PURE__ */ __name(() => runGmdEdgeJob(base.origin, env.CRON_SECRET), "run") },
      { name: "cdn", run: /* @__PURE__ */ __name(() => runDirectJob(base.origin, env.CRON_SECRET, "cdn", "/api/cron/cdn-vessel-plans"), "run") },
      {
        name: "dongnai",
        run: /* @__PURE__ */ __name(() => runDirectJob(base.origin, env.CRON_SECRET, "dongnai", "/api/cron/dongnai-vessel-plans"), "run")
      }
    ];
    const settled = await Promise.allSettled(jobs.map((job) => job.run()));
    const summary = [];
    const failed = [];
    settled.forEach((outcome, index) => {
      const name = jobs[index].name;
      if (outcome.status === "fulfilled") {
        summary.push(`${name}=${outcome.value}`);
      } else {
        const reason = formatError(outcome.reason);
        summary.push(`${name}=failed(${reason})`);
        failed.push(`${name}: ${reason}`);
      }
    });
    console.log(`Vessel plans cron: ${summary.join(", ")}`);
    if (failed.length > 0) {
      throw new Error(`Vessel plans cron failed (${failed.join("; ")})`);
    }
  }
};
var index_default = worker;
export {
  index_default as default,
  extractHiddenInputs,
  parseHcmInputDate
};
//# sourceMappingURL=index.js.map
