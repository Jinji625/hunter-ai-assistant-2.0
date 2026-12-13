import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html = readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const ids = new Map();
let focused, copied;
class Element {
  constructor(tag = 'div') {
    this.tag=tag; this.children=[]; this.dataset={}; this.value=''; this.textContent='';
    this.classList={toggle(){},add(){}};
  }
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  querySelectorAll(selector){return this.children.filter(node=>node.tag==='details' && (!selector.includes('[open]') || node.open));}
  setAttribute(){}
  removeAttribute(){}
  focus(){focused=this;}
  scrollIntoView(){}
  showModal(){this.open=true;}
  close(){this.open=false;}
}
for(const match of html.matchAll(/<(\w+)[^>]* id="([^"]+)"/g)) {
  assert.ok(!ids.has(match[2])); ids.set(match[2],new Element(match[1]));
}
const walk = node => [node,...(node.children || []).flatMap(walk)];
globalThis.document = {
  getElementById:id=>ids.get(id) || [...ids.values()].flatMap(walk).find(node=>node.id===id),
  createElement:tag=>new Element(tag),
  createTextNode:text=>({textContent:text})
};
Object.defineProperty(globalThis.navigator,'clipboard',{value:{writeText:async text=>{copied=text;}}});
globalThis.confirm=()=>true;
let voice;
globalThis.window={addEventListener(){},SpeechRecognition:class {
  constructor(){voice=this;}
  start(){}
  stop(){this.onend();}
  abort(){this.onend();}
}};
const get = id=>ids.get(id);
const text = id=>walk(get(id)).map(node=>node.textContent).join(' ');
await import('../dist/app.mjs');
assert.match(text('profile'),/历史档案 · 经理/);
assert.ok(walk(get('profile')).filter(node=>node.tag==='details').every(node=>node.open === false));
assert.doesNotMatch(text('profile'),/姓名/);
assert.equal(get('workbench').dataset.phase,'pre');
assert.equal(get('assist').hidden,true);
assert.doesNotMatch(html,/aria-label="通话阶段"/);
const scheduled = new Map();
let timerId = 0;
globalThis.setTimeout = (callback,delay) => {scheduled.set(++timerId,{callback,delay}); return timerId;};
globalThis.clearTimeout = id => scheduled.delete(id);
function advance() {
  const [id,task] = [...scheduled][0];
  scheduled.delete(id);
  task.callback();
}
get('speed').value = '1';
get('pre-start').onclick();
assert.equal(get('workbench').dataset.phase,'live');
assert.equal(get('assist').hidden,false);
assert.equal(get('play-time').textContent,'00:00 / 02:24');
assert.match(text('transcript'),/周宁/);
assert.equal([...scheduled.values()][0].delay,4000);
get('toggle').onclick();
assert.equal(scheduled.size,0);
get('speed').value='2';
get('toggle').onclick();
assert.equal([...scheduled.values()][0].delay,2000);
get('speed').value='4';
get('speed').onchange();
assert.equal([...scheduled.values()][0].delay,1000);
const transcript = get('transcript');
transcript.scrollHeight = 1000;
transcript.clientHeight = 200;
transcript.scrollTop = 150;
transcript.onscroll();
assert.equal(get('latest').hidden,false);
advance();
assert.equal(transcript.scrollTop,150);
get('latest').onclick();
assert.equal(transcript.scrollTop,1000);
assert.equal(get('latest').hidden,true);
for (let i = 2; i < 16; i++) advance();
assert.match(text('suggestions'),/这种安排对您的工作体验有什么影响/);
assert.doesNotMatch(text('transcript'),/采用规则建议/);
advance();
assert.match(text('transcript'),/采用规则建议/);
advance();
assert.match(text('dimensions'),/明确诉求.*希望直属负责人及核心团队同城/);
while (scheduled.size) advance();
assert.match(get('notes').value,/demo_lin_ib/);
assert.equal(get('workbench').dataset.phase,'post');
assert.equal(get('results').hidden,false);
assert.equal(get('candidate').hidden,true);
assert.equal(get('assist').hidden,true);
assert.equal(get('play-time').textContent,'02:24 / 02:24');
assert.equal(get('notes').hidden,true);
assert.match(text('record-text'),/六、后续跟进事项/);
walk(get('record-text')).find(node=>node.textContent==='原话 #10').onclick();
assert.equal(focused.id,'review-10');
assert.equal(get('evidence-panel').hidden,false);
const reviewButton=walk(get('archive-changes')).find(node=>node.textContent==='确认采用本次反馈');
reviewButton.onclick();
assert.match(text('archive-changes'),/已确认的变更/);
assert.match(get('notes').value,/已更新/);

assert.match(text('outcomes'),/新增档案信息.*档案变更.*明确诉求.*建议跟进/);
assert.match(text('candidate-role'),/高级经理/);
assert.equal(get('finish').hidden,true);
assert.equal(get('count').textContent,'36 条发言');
get('reset').onclick();
assert.equal(get('count').textContent,'1 条发言');
get('skip').onclick();
assert.equal(get('count').textContent,'36 条发言');
assert.equal(scheduled.size,0);
get('free-mode').onclick();
get('start').onclick();
for(let i=0;i<3;i++)get('sample').onclick();
assert.match(text('dimensions'),/异地管理与高频出差/);
const link=walk(get('dimensions')).find(node=>node.textContent==='原话 #3');
assert.doesNotMatch(text('dimensions'),/\b\d+\s*\/\s*\d+\b/);
link.onclick();
assert.equal(focused.id,'line-3');
walk(get('profile')).find(node=>node.textContent==='确认采用本次反馈').onclick();
assert.match(text('profile'),/已更新/);
get('speaker').value='候选人';
get('utterance').value='期望机构：精品投行';
get('input').onsubmit({preventDefault(){}});
assert.match(text('transcript'),/手动输入/);
get('mic').onclick();
assert.equal(voice,undefined);
get('consent').checked=true;
get('mic').onclick();
voice.onresult({resultIndex:0,results:[Object.assign([{transcript:'团队氛围：沟通直接'}],{isFinal:true})]});
assert.match(text('transcript'),/麦克风识别/);
get('mic').onclick();
for(let i=3;i<9;i++)get('sample').onclick();
get('finish').onclick();
assert.match(get('notes').value,/六、后续跟进事项/);
assert.match(get('notes').value,/期望机构：精品投行/);
get('edit-record').onclick();
assert.equal(get('notes').hidden,false);
get('notes').value+='\n顾问已补充。';
get('edit-record').onclick();
assert.match(text('record-text'),/顾问已补充/);
await get('copy').onclick();
assert.ok(copied.endsWith('顾问已补充。'));
get('reset').onclick();
assert.equal(get('count').textContent,'0 条发言');
console.log('UI event smoke test passed (mock DOM, speech and clipboard).');
