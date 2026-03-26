import { RESOURCES } from "../data/resources";

const TIMEOUT_MS = 8000;

async function checkUrl(url: string): Promise<{ ok: boolean; status: number | string }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    const res = await fetch(url, {
      method: "HEAD",
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
    });
    clearTimeout(timer);
    return { ok: res.ok, status: res.status };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("abort")) return { ok: false, status: "TIMEOUT" };
    return { ok: false, status: msg.slice(0, 60) };
  }
}

async function main() {
  const toCheck = RESOURCES.filter((r) => r.url && r.url.trim() !== "");

  console.log(`\nChecking ${toCheck.length} URLs...\n`);

  const broken: { title: string; url: string; status: number | string }[] = [];

  for (const r of toCheck) {
    const result = await checkUrl(r.url);
    if (result.ok) {
      console.log(`  [OK]     ${r.title}`);
    } else {
      console.log(`  [BROKEN] ${r.title}`);
      console.log(`           ${r.url}`);
      console.log(`           Status: ${result.status}`);
      broken.push({ title: r.title, url: r.url, status: result.status });
    }
  }

  console.log(`\n${"─".repeat(60)}`);
  console.log(`Total checked: ${toCheck.length}`);
  console.log(`Broken: ${broken.length}`);
  console.log(`OK: ${toCheck.length - broken.length}`);

  if (broken.length > 0) {
    console.log(`\nBROKEN LINKS SUMMARY:`);
    broken.forEach((b, i) => {
      console.log(`\n${i + 1}. ${b.title}`);
      console.log(`   URL: ${b.url}`);
      console.log(`   Status: ${b.status}`);
    });
  }
}

main().catch(console.error);
