// Uploads rendered textbook pages to the PRIVATE bucket `textbook-pages`:
//   Class 5: content/generated/pages/{bn,en}/pNNN.webp     -> {bn,en}/pNNN.webp
//   others:  content/generated/pages/g{N}/{bn,en}/pNNN.webp -> g{N}/{bn,en}/pNNN.webp
// Optional argument: grades to upload, e.g. `upload-pages.ts 3 4 6` (default: all that exist).
// Run: npm run content:upload   (needs SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in supabase/functions/.env)
import { createClient } from "@supabase/supabase-js";

const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !key) { console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in supabase/functions/.env"); Deno.exit(1); }
const sb = createClient(url, key, { auth: { persistSession: false } });
const root = new URL("../generated/pages/", import.meta.url);
let done = 0, failed = 0;
const wanted = Deno.args.map(Number).filter((g) => g);
for (const grade of [3, 4, 5, 6].filter((g) => !wanted.length || wanted.includes(g))) {
  const prefix = grade === 5 ? "" : `g${grade}/`; // Class 5 was uploaded first, without a prefix
  for (const lang of ["bn", "en"]) {
    let entries: Deno.DirEntry[] = [];
    try { entries = [...Deno.readDirSync(new URL(`${prefix}${lang}/`, root))]; } catch { console.error(`skip: no rendered pages for class ${grade} ${lang}`); continue; }
    for (const f of entries) {
      if (!/^p\d{3}\.webp$/.test(f.name)) continue;
      const bytes = await Deno.readFile(new URL(`${prefix}${lang}/${f.name}`, root));
      const { error } = await sb.storage.from("textbook-pages").upload(`${prefix}${lang}/${f.name}`, bytes, { contentType: "image/webp", upsert: true });
      if (error) { failed++; console.error(`${prefix}${lang}/${f.name}: ${error.message}`); } else done++;
    }
  }
}
console.log(`uploaded ${done}, failed ${failed}`);
if (failed) Deno.exit(1);
