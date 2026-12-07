import fs from 'node:fs'; import path from 'node:path';
const rd=p=>fs.readFileSync(p,'utf8').split('\n').filter(Boolean).map(l=>{try{return JSON.parse(l)}catch{return null}}).filter(e=>e&&e.timestamp);
const cat=(n,i)=>{ const s=(n+' '+JSON.stringify(i)).toLowerCase();
 if(n==='Agent'||n==='SendMessage'||n==='TaskStop'||n==='Monitor') return 'dispatch/wait';
 if(/retro|e2e-kit.*(clone|commit|push)|kit retro/.test(s)) return 'kit-retro';
 if(/ledger\.mjs|run-log|evidence\/|e-s\d|state\.yaml|validate|progress|\.md\\"|sheets\/|>> .*runs\//.test(s)) return 'records/ledger';
 if(n.startsWith('mcp__browser')||n.startsWith('mcp__playwright')) return 'browser-mcp';
 if(/playwright|e2e_base_url|\.spec\.ts|npx playwright|e2e/.test(s)) return 'e2e-run';
 if(/jest|nx test|vitest|tsc|lint|eslint|nx run/.test(s)) return 'unit/tsc/lint';
 if(/localhost:300|serve|dev server|netstat|get-nettcp|port 300|taskkill|stop-process/.test(s)) return 'dev-server';
 if(/worktree|git (fetch|push|checkout|switch|commit|clone)|gh pr|pr-sync/.test(s)) return 'git/worktree/pr';
 if(/jira|atlassian|attach/.test(s)) return 'ticket';
 if(['Read','Grep','Glob'].includes(n)||/\b(grep|cat|sed -n|ls|find|head)\b/.test(s)) return 'read/search';
 if(['Edit','Write'].includes(n)) return 'edit';
 return 'other'; };
const agg={}; let tot=0;
function walk(f,label){ const L=rd(f); let prev=null; let carry=0;
 const pend=new Map();
 for(const e of L){ const t=Date.parse(e.timestamp);
   if(e.type==='assistant'){ const tus=(e.message?.content||[]).filter(c=>c.type==='tool_use'); const d0=(prev!==null&&t-prev<20*60000)?t-prev:0;
     if(!tus.length){ carry+=d0; } else { const c=cat(tus[0].name,tus[0].input); agg[c]=(agg[c]||0)+d0+carry; tot+=d0+carry; carry=0; } for(const u of tus) pend.set(u.id,cat(u.name,u.input)); }
   if(e.type==='user'){ const cs=Array.isArray(e.message?.content)?e.message.content:[]; for(const c of cs) if(c.type==='tool_result'&&pend.has(c.tool_use_id)&&prev!==null){ const d=t-prev; const k=pend.get(c.tool_use_id); if(k!=='dispatch/wait'&&d<20*60000){agg[k]=(agg[k]||0)+d; tot+=d;} } }
   if(e.type==="user"&&carry&&!(Array.isArray(e.message?.content)&&e.message.content.some(c=>c.type==="tool_result"))){agg["prose/report"]=(agg["prose/report"]||0)+carry;tot+=carry;carry=0;} prev=t; } if(carry){agg["prose/report"]=(agg["prose/report"]||0)+carry;tot+=carry;} }
// TRANSCRIPTS_DIR: the project's transcript folder (~/.claude/projects/<cwd slug>); arguments: session IDs.
if (!process.env.TRANSCRIPTS_DIR) throw new Error('set TRANSCRIPTS_DIR to the project transcript folder');
const root = process.env.TRANSCRIPTS_DIR.split('\\').join('/').replace(/\/?$/, '/');
for(const id of process.argv.slice(2)){ walk(root+id+'.jsonl'); const d=root+id+'/subagents'; if(fs.existsSync(d)) for(const s of fs.readdirSync(d).filter(x=>x.endsWith('.jsonl'))) walk(path.join(d,s)); }
console.log(`total agent-minutes (main+subagents, excl. idle waits) ${(tot/60000).toFixed(0)}`);
for(const [k,v] of Object.entries(agg).sort((a,b)=>b[1]-a[1])) console.log(`${k.padEnd(18)} ${(v/60000).toFixed(0).padStart(4)} min  ${(100*v/tot).toFixed(0)}%`);
