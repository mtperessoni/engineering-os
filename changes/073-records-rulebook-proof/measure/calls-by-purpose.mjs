import fs from 'node:fs'; import path from 'node:path';
const rd=p=>fs.readFileSync(p,'utf8').split('\n').filter(Boolean).map(l=>{try{return JSON.parse(l)}catch{return null}}).filter(Boolean);
const U=String.fromCharCode(106,101,115,116);
const R=[
 ['dispatch/continue', (n,s)=>/^(Agent|SendMessage|TaskStop|Monitor|TaskOutput)$/.test(n)],
 ['load-tooldefs', (n,s)=>n==='ToolSearch'||n==='Skill'],
 ['tests', (n,s)=>new RegExp(`playwright test|${U}|nx test|tsc |tsc"|--noEmit|eslint|E2E_BASE_URL`,'i').test(s)],
 ['browser-mcp', (n,s)=>n.startsWith('mcp__browser')||n.startsWith('mcp__playwright')],
 ['ledger/validate/checks', (n,s)=>/ledger\.mjs|checks\.mjs/.test(s)],
 ['self-metrics (collect/run-log/pr-sync)', (n,s)=>/collect\.mjs|run-log\/|pr-sync|outcomes\.mjs/.test(s)],
 ['read EOS rules/playbooks', (n,s)=>/engineering-os[\/](playbooks|rules|agents|docs|tools[\/][\w-]+[\/]README)/i.test(s)&&!/Write|Edit/.test(n)],
 ['read e2e-kit docs/code', (n,s)=>/e2e-kit/i.test(s)&&!/^(Write|Edit)$/.test(n)&&!/playwright test/.test(s)],
 ['write run records/briefs', (n,s)=>(/^(Write|Edit)$/.test(n)&&/eos-vault/i.test(s))||/>>? ?"?\$?R?[^|]*(runs[\/]|evidence|sheets|subagents)/.test(s)],
 ['read run records', (n,s)=>/eos-vault[\/]projects[\/]a[\/]tickets|\$R\b|\$R\//i.test(s)],
 ['edit product code', (n,s)=>/^(Write|Edit)$/.test(n)],
 ['git/worktree/PR', (n,s)=>/\bgit\b|worktree|gh pr|orca/.test(s)],
 ['dev server/ports/process', (n,s)=>/localhost:30|netstat|NetTCP|taskkill|Stop-Process|npm (run )?start|nx serve|serve\b/i.test(s)],
 ['ticket (Jira)', (n,s)=>/atlassian|jira/i.test(n+s)],
 ['read/search product code', (n,s)=>/^(Read|Grep|Glob)$/.test(n)||/\b(grep|rg|cat|sed -n|head|tail|ls|find)\b/.test(s)],
 ['other', ()=>true]];
const tot={}; const per={};
// TRANSCRIPTS_DIR: the project's transcript folder (~/.claude/projects/<cwd slug>); arguments: session IDs.
if (!process.env.TRANSCRIPTS_DIR) throw new Error('set TRANSCRIPTS_DIR to the project transcript folder');
const root = process.env.TRANSCRIPTS_DIR.split('\\').join('/').replace(/\/?$/, '/');
const ids=process.argv.slice(2);
for(const id of ids){ const files=[root+id+'.jsonl', ...fs.readdirSync(root+id+'/subagents').filter(x=>x.endsWith('.jsonl')).map(x=>root+id+'/subagents/'+x)];
 for(const f of files) for(const e of rd(f)) if(e.type==='assistant') for(const c of e.message?.content||[]) if(c.type==='tool_use'){ const s=JSON.stringify(c.input); const k=R.find(([,fn])=>fn(c.name,s))[0]; tot[k]=(tot[k]||0)+1; } }
const all=Object.values(tot).reduce((a,b)=>a+b,0);
console.log(`calls over ${ids.length} runs: ${all} (avg ${Math.round(all/ids.length)}/run)`);
for(const [k,v] of Object.entries(tot).sort((a,b)=>b[1]-a[1])) console.log(`${k.padEnd(40)} ${String(Math.round(v/ids.length)).padStart(4)}/run  ${(100*v/all).toFixed(0)}%`);
