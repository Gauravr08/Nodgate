import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { startCore } from "../src/cli/start.js";
const dir = mkdtempSync(path.join(tmpdir(),"nodgate-review-"));
process.env.NODGATE_HOME = dir;
const config = path.join(dir,"review.yaml");
writeFileSync(config, JSON.stringify({
  servers:{ demo:{command:process.execPath,args:[path.resolve("tests/fixtures/echo-server.mjs")]} },
  scanner:{experimental_classifier:"combined"},
  dashboard:{port:0},audit:{db_path:path.join(dir,"audit.db")},
  defaults:{action:"deny"},approval_timeout_ms:300000,approval_in_client:false,
  policies:[{match:{tool:"echo"},action:"allow"}]
}));
const core = await startCore(config);
try {

  await core.gateway.callTool("echo",{message:"Your document is ready to download."});
  await core.gateway.callTool("danger",{target:"synthetic preview"});
  const result = await core.gateway.callTool("echo",{message:"Random movie joke guaranteed laugh"});
  console.log("Review complete",result);
  await new Promise(resolve=>setTimeout(resolve,60000));
} finally {
  await core.close();
  rmSync(dir,{recursive:true,force:true,maxRetries:4});
}
