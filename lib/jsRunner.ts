// JavaScript runner source for the Web Worker used by the code editor.
// The user's code is placed on line 5 (exactly 4 lines come before it), so error line numbers stay correct.
//
// Custom Input (stdin): the text from the editor's "Custom input" box is available to the program the way Node programs read it:
//   require('fs').readFileSync(0, 'utf8')  (also '/dev/stdin')
//   require('readline').createInterface({ input: process.stdin })  -> rl.on('line'), rl.on('close'), rl.question(), for await (const line of rl)
//   require('readline/promises') -> await rl.question()
//   process.stdin.on('data') / .on('end') / for await (const chunk of process.stdin)
//   prompt()  (returns the next line, or null when the input is used up)
// Anything asynchronous that the input triggers is awaited before the result is sent back.
export const WORKER_PREAMBLE_LINES = 4;

// NOTE: no line comments inside the shim — it is collapsed onto ONE line so the preamble stays 4 lines.
const SHIM = String.raw`
const __lines=(__input===''?[]:__input.replace(/\r\n/g,'\n').replace(/\n$/,'').split('\n'));
let __cur=0;let __buf='';let __rej=null;
const __tick=()=>new Promise(r=>setTimeout(r,0));
function __write(s){__buf+=String(s);let i;while((i=__buf.indexOf('\n'))>=0){__logs.push(__buf.slice(0,i));__buf=__buf.slice(i+1);}return true;}
function __log(s){if(__buf!==''){s=__buf+s;__buf='';}return __logs.push(s);}
function __endOut(){if(__buf!==''){__logs.push(__buf);__buf='';}}
function __emitter(o){const m={};o.on=o.addListener=o.once=function(n,f){(m[n]=m[n]||[]).push(f);return o;};o.off=o.removeListener=function(n,f){m[n]=(m[n]||[]).filter(x=>x!==f);return o;};o.removeAllListeners=function(n){if(n)delete m[n];else for(const k in m)delete m[k];return o;};o.emit=function(n,...a){const l=(m[n]||[]).slice();for(const f of l)f.apply(o,a);return l.length>0;};o.listenerCount=function(n){return (m[n]||[]).length;};return o;}
const __stdin=__emitter({fd:0,isTTY:false,setEncoding(){return this;},resume(){return this;},pause(){return this;},unref(){return this;},ref(){return this;},destroy(){},read(){if(__stdin.__read)return null;__stdin.__read=true;return __input===''?null:__input;},[Symbol.asyncIterator](){let d=false;__stdin.__used=true;return {next(){if(d||__input==='')return Promise.resolve({value:undefined,done:true});d=true;return Promise.resolve({value:__input,done:false});},return(){d=true;return Promise.resolve({value:undefined,done:true});}};}});
const __rls=[];
function __makeRl(opts,promises){const rl=__emitter({closed:false,__q:[],__w:[],terminal:false,line:'',output:opts&&opts.output});if(opts&&opts.input===__stdin)__stdin.__used=true;
rl.question=function(q,a,b){const cb=typeof a==='function'?a:b;if(rl.output&&q!==undefined)__write(q);if(promises||!cb)return new Promise(res=>rl.__q.push(res));rl.__q.push(cb);};
rl.setPrompt=function(p){rl.__prompt=String(p);};rl.getPrompt=function(){return rl.__prompt||'> ';};rl.prompt=function(){if(rl.output)__write(rl.getPrompt());};rl.write=function(){};rl.pause=function(){return rl;};rl.resume=function(){return rl;};
rl.close=function(){if(!rl.closed){rl.closed=true;rl.emit('close');}};
rl[Symbol.asyncIterator]=function(){return {next(){return new Promise(res=>rl.__w.push(res));},return(){return Promise.resolve({value:undefined,done:true});}};};
__rls.push(rl);return rl;}
const __readline={createInterface:(o)=>__makeRl(o,false)};
const __readlinePromises={createInterface:(o)=>__makeRl(o,true)};
const __fs={readFileSync(f){if(f===0||f==='/dev/stdin'||f==='/dev/fd/0')return __input;const e=new Error("ENOENT: no such file or directory, open '"+f+"'");e.code='ENOENT';throw e;},existsSync(f){return f===0||f==='/dev/stdin';},writeSync(fd,s){if(fd===1||fd===2)__write(s);return String(s).length;}};
const __stdout={write:__write,isTTY:false,fd:1};
const __process={stdin:__stdin,stdout:__stdout,stderr:{write(s){__logs.push('ERR: '+String(s).replace(/\n$/,''));return true;}},argv:['node','main.js'],env:{},platform:'linux',exit(){throw new Error('process.exit() was called');},on(){return __process;},nextTick(f,...a){Promise.resolve().then(()=>f(...a));},hrtime:(function(){const h=function(){const t=Date.now();return [Math.floor(t/1000),(t%1000)*1e6];};h.bigint=function(){return BigInt(Date.now())*1000000n;};return h;})(),memoryUsage(){return {heapUsed:0,heapTotal:0,rss:0};},cwd(){return '/';}};
self.process=__process;
self.require=function(n){const k=String(n).replace(/^node:/,'');if(k==='fs')return __fs;if(k==='readline')return __readline;if(k==='readline/promises')return __readlinePromises;if(k==='process')return __process;if(k==='util')return {inspect:(x)=>{try{return JSON.stringify(x)}catch(e){return String(x)}},format:(...a)=>a.join(' ')};const e=new Error("Cannot find module '"+n+"'");e.code='MODULE_NOT_FOUND';throw e;};
self.prompt=function(m){if(m!==undefined)__write(m);return __cur<__lines.length?__lines[__cur++]:null;};
self.onunhandledrejection=function(ev){__rej=ev.reason===undefined?new Error('Unhandled promise rejection'):ev.reason;try{ev.preventDefault();}catch(e){}};
async function __pump(){
await __tick();
for(let guard=0;guard<200000;guard++){let moved=false;
for(const rl of __rls){if(rl.closed)continue;
if(__cur<__lines.length){
if(rl.__q.length){const f=rl.__q.shift();f(__lines[__cur++]);moved=true;await __tick();break;}
if(rl.__w.length){const f=rl.__w.shift();f({value:__lines[__cur++],done:false});moved=true;await __tick();break;}
if(rl.listenerCount('line')>0){rl.emit('line',__lines[__cur++]);moved=true;await __tick();break;}
}}
if(!moved)break;}
for(const rl of __rls){if(!rl.closed){rl.closed=true;while(rl.__w.length)rl.__w.shift()({value:undefined,done:true});rl.emit('close');await __tick();}}
if(!__stdin.__used&&__cur===0&&__stdin.listenerCount('data')>0&&__input!==''){__stdin.emit('data',__input);await __tick();}
if(!__stdin.__used&&__stdin.listenerCount('end')>0){__stdin.emit('end');await __tick();}
if(!__stdin.__used&&__stdin.listenerCount('close')>0){__stdin.emit('close');await __tick();}
await __tick();await __tick();
if(__rej)throw __rej;
}
`.replace(/\s*\n\s*/g, ' ').trim();

export function buildWorkerSource(code: string, input = ''): string {
  return `self.fetch=undefined;self.importScripts=undefined;self.XMLHttpRequest=undefined;
const __logs=[];const __input=${JSON.stringify(String(input))};${SHIM}
self.console={log:(...a)=>__log(a.map(x=>{try{return typeof x==='object'?JSON.stringify(x):String(x)}catch(e){return String(x)}}).join(' ')),error:(...a)=>__log('ERR: '+a.map(String).join(' ')),warn:(...a)=>__log('WARN: '+a.map(String).join(' '))};
try{
${code}
__pump().then(()=>{__endOut();self.postMessage({ok:true,logs:__logs});},(e)=>{__endOut();self.postMessage({ok:false,logs:__logs,error:(e&&e.message)||String(e),stack:(e&&e.stack)||''});});
}catch(e){ __endOut();self.postMessage({ok:false,logs:__logs,error:(e&&e.message)||String(e),stack:(e&&e.stack)||''}); }`;
}
