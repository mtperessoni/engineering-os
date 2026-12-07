import fs from 'node:fs';
const L=fs.readFileSync(process.argv[2],'utf8').split('\n').filter(Boolean).map(l=>{try{return JSON.parse(l)}catch{}}).filter(e=>e&&e.timestamp);
const U=String.fromCharCode(106,101,115,116); const re=new RegExp(`playwright|${U}|nx test|tsc|eslint|E2E_BASE_URL`,'i');
const pend=new Map(); const agg={};
for(const e of L){const t=Date.parse(e.timestamp);
 if(e.type==='assistant') for(const c of e.message?.content||[]) if(c.type==='tool_use'){const s=JSON.stringify(c.input); if(re.test(s)) pend.set(c.id,{t,s});}
 if(e.type==='user'&&Array.isArray(e.message?.content)) for(const c of e.message.content) if(c.type==='tool_result'&&pend.has(c.tool_use_id)){const {t:t0,s}=pend.get(c.tool_use_id);
   const kind=/playwright|E2E_BASE_URL/i.test(s)?'e2e':/tsc/.test(s)?'tsc':/eslint/.test(s)?'lint':'unit';
   const out=JSON.stringify(c.content).replace(/\n/g,' '); const res=/(\d+) failed/.test(out)?'RED':/passed|PASS|exit 0/.test(out)?'green':'?';
   const k=kind; agg[k]??={n:0,min:0,red:0}; agg[k].n++; agg[k].min+=(t-t0)/60000; if(res==='RED')agg[k].red++;
   console.log(`${new Date(t0).toISOString().slice(11,16)} ${((t-t0)/60000).toFixed(1)}m ${kind.padEnd(4)} ${res}`);}}
console.log(JSON.stringify(agg));
