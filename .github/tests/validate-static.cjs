const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,"../..");
const html=fs.readFileSync(path.join(root,"index.html"),"utf8");
assert.match(html,/<html[\s>]/i);assert.match(html,/<\/html>/i);
const matches=[...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/gi)];
assert.equal(matches.length,3);
for(const [,file] of matches){const abs=path.resolve(root,file);assert.ok(abs.startsWith(root+path.sep));new vm.Script(fs.readFileSync(abs,"utf8"),{filename:file});}
const sources=html+fs.readFileSync(path.join(root,"js/live-data.js"),"utf8")+fs.readFileSync(path.join(root,"js/app.js"),"utf8");
assert.doesNotMatch(sources,/<script[^>]+snapshot-data|MONDAY_API_TOKEN|change_multiple_column_values|create_subitem|create_item|archive_item/i,"No live project snapshot, credentials, or write operations in client code.");
console.log("HTML and all referenced JavaScript validated; no embedded project snapshot or write operations.");
