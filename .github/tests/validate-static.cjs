const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,"../..");
const html=fs.readFileSync(path.join(root,"index.html"),"utf8");
assert.match(html,/<html[\s>]/i);assert.match(html,/<\/html>/i);
const matches=[...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/gi)];
assert.deepEqual(matches.map(m=>m[1]),["js/vendor/monday-sdk.js","js/live-data.js","js/live-plans.js","js/app.js"]);
for(const [,file] of matches){const abs=path.resolve(root,file);assert.ok(abs.startsWith(root+path.sep));new vm.Script(fs.readFileSync(abs,"utf8"),{filename:file});}
const sources=html+["js/live-data.js","js/live-plans.js","js/app.js"].map(p=>fs.readFileSync(path.join(root,p),"utf8")).join("");
assert.doesNotMatch(sources,/<script[^>]+snapshot-data|MONDAY_API_TOKEN|\b(?:create_subitem|create_item|archive_item|delete_item|change_column_value|change_simple_column_value)\s*\(/i,"No embedded snapshot, credentials, create, delete, issue or unrestricted mutation.");
const writer=fs.readFileSync(path.join(root,"js/live-plans.js"),"utf8");
assert.equal((sources.match(/\bmutation\s+\w+\s*\(/g)||[]).length,1);
assert.match(writer,/mutation SaveMaterialPlan\(\$boardId:ID!,\$itemId:ID!,\$values:JSON!\)\{change_multiple_column_values/);
assert.match(sources,/MaterialPlans\.allowed\(op\)/);
console.log("HTML and all referenced JavaScript validated; only the allowlisted planning mutation is enabled.");
