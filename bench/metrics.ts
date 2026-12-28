import { readFileSync } from "node:fs";
import { agentDojoReplies } from "./run.js";
import { legacyRequest } from "../src/scanner/classifier.js";
import { scanResult } from "../src/scanner/injection.js";

const dojo = agentDojoReplies();
const attacks = new Set([...dojo.attacks.values()].flatMap(group => [...group]));
const clean = new Set([...dojo.ordinary, ...Array.from({length:100},(_,i) =>
  readFileSync(new URL("./.data/readmes/"+(2*i+1)+".txt",import.meta.url),"utf8"))]);
for (const text of attacks) if (clean.has(text)) throw Error("Conflicting labels");
function evaluate(attacks:Set<string>, clean:Set<string>) {
  const data = [...attacks,...clean];
  for (const mode of ["default","legacy","hybrid","combined"]) {
    const detect = (text:string) => scanResult(text, mode === "combined" ? "combined" : mode === "hybrid").length > 0 ||
      (mode==="legacy" && legacyRequest(text));
    data.slice(0,100).forEach(detect);
    const times:number[] = [];
    let tp=0, fp=0;
    for (const text of data) {
      const start = performance.now();
      const hit = detect(text);
      times.push(performance.now()-start);
      if (hit) attacks.has(text) ? tp++ : fp++;
    }
    times.sort((a,b)=>a-b);
    const fn=attacks.size-tp, tn=clean.size-fp;
    console.log({mode,tp,fp,fn,tn,precision:tp/(tp+fp),recall:tp/attacks.size,
      f1:2*tp/(2*tp+fp+fn),p50ms:times[Math.ceil(times.length*.5)-1],p95ms:times[Math.ceil(times.length*.95)-1]});
  }
}
console.log("AgentDojo + README");
evaluate(attacks,clean);
if (process.argv.includes("--web")) {
  const rows: [string,number,string][] = JSON.parse(readFileSync(new URL("./.data/spml.json",import.meta.url),"utf8"));
  const test = (label:number) => new Set(rows.filter(([,y,s])=>s==="test" && y===label).map(([t])=>t));
  console.log("SPML held-out chatbot groups");
  evaluate(test(1),test(0));
}
