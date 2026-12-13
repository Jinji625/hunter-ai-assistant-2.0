import {script} from '../dist/demo.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {samples,history,profileFields,analyze,tenure,potential,assess,questions,makeRecord,taxonomy} from '../dist/rules.mjs';

const lines = samples.map(([speaker,text],i) => ({speaker,text,id:i+1}));
const now = new Date(2026,11,13);
const analyzeCall = (input = lines,reviews = {},categories = taxonomy) => analyze(input,reviews,categories,now);

test('loads all historical fields and shows missing items distinctly',() => {
  const values = analyzeCall([]);
  assert.ok(profileFields.every(field => values[field]));
  assert.equal(values.当前职级.prior,history.当前职级);
  assert.equal(values.当前职级.status,'待核实');
  assert.equal(values.手机号.status,'待补充');
  assert.equal(assess(values).match.known.length,0);
});
test('calculates tenures from the two independent date fields',() => {
  const values = analyzeCall();
  assert.equal(values.总从业年限.current,'10年5个月');
  assert.equal(values.投行从业年限.current,'8年4个月');
  assert.equal(tenure('2026-13',now),'');
  assert.equal(tenure('2027-01',now),'');
});
test('preserves history while accepting or reopening feedback conflicts',() => {
  let values = analyzeCall();
  assert.equal(values.当前职级.status,'待核实');
  const reviews = {当前职级:{line:2,value:'高级经理',accepted:true}};
  values = analyzeCall(lines,reviews);
  assert.equal(values.当前职级.status,'已更新');
  assert.equal(values.当前职级.prior,'经理');
  assert.equal(analyzeCall([...lines,{id:10,speaker:'候选人',text:'当前职级：总监'}],reviews).当前职级.status,'待核实');
});
test('derives a grounded mobility signal without fabricating an explicit preference',() => {
  const values = analyzeCall(lines.slice(0,3));
  assert.equal(values.个人Base地.current,'深圳');
  assert.equal(values.团队核心Base地.current,'上海');
  assert.equal(values.直属领导Base地.current,'上海');
  assert.equal(values.出差频率.current,'长期出差');
  assert.deepEqual(potential(values)[0].evidence,[3]);
  assert.equal(values.期望Base地.current,undefined);
  assert.deepEqual(new Set(questions(values).map(item => item.type)),new Set(['还可以问','核对一下','顺着聊']));
  assert.equal(potential(analyzeCall([{...lines[2],speaker:'顾问'}])).length,0);
});
test('keeps originals, classification and activity types separate',() => {
  const values = analyzeCall(lines,{}, {科技:['半导体']});
  assert.equal(values.行业组原名.current,'硬科技组');
  assert.equal(values.标准行业组.current,'科技');
  assert.equal(values.业务类型.current,'IPO、再融资');
});
test('generates six sections and labels hypothesis and absent facts',() => {
  const values = analyzeCall();
  const record = makeRecord(values);
  assert.equal(record.match(/^[一二三四五六]、/gm).length,6);
  assert.match(record,/待核实的潜在诉求\n.*原话 #3/);
  assert.match(record,/期望机构：待补充/);
  assert.match(record,/当前职级｜历史：经理｜本次：高级经理｜待核实/);
});

test('phrases checks as spoken questions with separate context for the consultant',() => {
  const suggestions = questions(analyzeCall(lines.slice(0,3)));
  const role = suggestions.find(item => item.context?.startsWith('当前职级'));
  const base = suggestions.find(item => item.context?.startsWith('个人Base地'));
  const travel = suggestions.find(item => item.context?.startsWith('出差频率'));
  assert.match(role.question,/什么时候调整/);
  assert.match(base.question,/主要在深圳办公/);
  assert.match(travel.question,/上个月.*几趟/);
  assert.match(role.context,/经理.*高级经理/);
  assert.ok(suggestions.every(item => item.question && !item.question.includes('生效时间')));
});

test('grounds assessment in current evidence and distinguishes match gaps from unknowns',() => {
  const demo = script.map(([speaker,text,annotations,tag],i) => ({speaker,text,annotations,tag,id:i+1}));
  const initial = assess(analyzeCall([]));
  assert.equal(initial.match.gaps.length,0);
  assert.equal(initial.match.known.length,0);
  const interim = assess(analyzeCall(demo.slice(0,16)));
  assert.deepEqual(interim.match.known[0].evidence,[14]);
  assert.deepEqual(interim.match.gaps[0].evidence,[14]);
  assert.deepEqual(interim.needs.signals[0].evidence,[16]);
  const end = assess(analyzeCall(demo));
  assert.equal(end.needs.signals.length,0);
  assert.deepEqual(end.needs.known.find(item => item.label === '团队氛围').evidence,[18]);
  assert.ok(end.match.known.some(item => item.label === '岗位常驻深圳'));
  assert.ok(end.intent.known.some(item => item.label === '跳槽意愿'));
});
