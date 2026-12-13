import {script} from './demo.mjs';
import {categories,taxonomy,samples,analyze,questions,assess,companyEvidence,makeRecord} from './rules.mjs';

const get = id => document.getElementById(id);
const create = (tag,text = '',className = '') => {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
};
let phase = 'pre';
let mode = 'demo';
let paused = false;
let lines = [];
let reviews = Object.create(null);
let classification = taxonomy;
let sampleIndex = 0;
let timer = null;
let recognition = null;
let followTranscript = true;
let featuredQuestion = '';
let freshLine = 0;
let editingRecord = false;
let generatedRecord = '';
const lineDuration = 4;

function navigateEvidence(id) {
  const review = phase === 'post';
  if (review) get('evidence-panel').hidden = false;
  if (!review) {
    followTranscript = false;
    get('latest').hidden = false;
  }
  const target = get((review ? 'review-' : 'line-') + id);
  target?.focus();
  target?.scrollIntoView({block:'nearest'});
}

function links(ids) {
  const row = create('span','','source-links');
  for (const id of new Set(ids)) {
    const button = create('button','原话 #' + id,'link evidence');
    button.type = 'button';
    button.onclick = () => navigateEvidence(id);
    row.append(button);
  }
  return row;
}

function drawLines(container,prefix) {
  const previous = Number(container.dataset.rendered || 0);
  if (previous > lines.length) container.replaceChildren();
  const start = previous > lines.length ? 0 : previous;
  container.dataset.rendered = String(lines.length);
  container.append(...lines.slice(start).map(line => {
    const item = create('li','','utterance' + (line.speaker === '顾问' ? ' consultant' : '') + (line.tag === '采用规则建议' ? ' adopted' : ''));
    item.id = prefix + line.id;
    item.tabIndex = -1;
    item.append(create('span',`#${line.id} · ${line.speaker} · ${line.time} · ${line.source}${line.tag === '采用规则建议' ? ' · 采用规则建议' : ''}`,'meta'),
      document.createTextNode(line.text));
    return item;
  }));
}

function acceptFeedback(field) {
  reviews[field.label] = {line:field.evidence.at(-1).line,value:field.current,accepted:true};
  if (phase === 'post') {
    const next = makeRecord(analyze(lines,reviews,classification));
    if (get('notes').value === generatedRecord) {
      get('notes').value = next;
      drawRecordText();
    } else {
      get('status').textContent = '档案变更已确认。已保留你编辑过的纪要，请核对相应段落。';
    }
    generatedRecord = next;
  }
  render();
}

function fieldCard(field,allowReview = false) {
  const fresh = phase === 'live' && field.evidence.at(-1)?.line === freshLine && field.evidence.length;
  const wrapper = create('div','','field-card' + (fresh ? ' fresh' : ''));
  const row = create('div','','row');
  const badge = field.status === '待核实' ? ' verify' : field.status === '已更新' ? ' update' : '';
  row.append(create('strong',field.label),create('span',field.status,'badge' + badge));
  wrapper.append(row);
  if (field.current) wrapper.append(create('p',field.current,'field-current'));
  if (field.prior && field.prior !== field.current) {
    wrapper.append(create('p','历史档案 · ' + field.prior,'field-history'));
  }
  const previous = field.evidence.slice(0,-1);
  if (previous.length) wrapper.append(create('p','本次较早反馈 · ' + previous.map(item => `#${item.line} ${item.value}`).join('；')));
  wrapper.append(links(field.evidence.map(item => item.line)));
  if (allowReview && field.conflict && field.status === '待核实' && field.current &&
      !['总从业年限','投行从业年限'].includes(field.label)) {
    const button = create('button','确认采用本次反馈','link');
    button.onclick = () => acceptFeedback(field);
    wrapper.append(button);
  }
  return wrapper;
}

function drawProfile(values) {
  const overview = ['总从业年限','投行从业年限','行业组原名','业务类型','年度总包','基本薪资','奖金','个人Base地','团队核心Base地'];
  const profile = get('profile');
  const expanded = new Map([...profile.querySelectorAll('details')].map(group => [group.dataset.profileGroup,group.open]));
  const visible = create('section','','profile-overview');
  visible.append(...overview.map(label => fieldCard(values[label],phase === 'live')));
  const hideLabels = new Set([...overview,'姓名']);
  const groups = Object.entries(categories).map(([category,labels]) =>
    [category,labels.filter(label => !hideLabels.has(label))]).filter(([,labels]) => labels.length);
  const details = groups.map(([category,labels]) => {
    const group = create('details','','profile-group');
    group.dataset.profileGroup = category;
    group.open = expanded.get(category) ?? false;
    group.append(create('summary',category),...labels.map(label => fieldCard(values[label],phase === 'live')));
    return group;
  });
  const history = create('details','','profile-group history-group');
  history.dataset.profileGroup = 'history';
  history.open = expanded.get('history') ?? false;
  history.append(create('summary','历史档案'),...Object.values(categories).flat().filter(label => label !== '姓名' && values[label].prior)
    .map(label => {
      const row = create('p','','history-row');
      row.append(create('span',label),create('span',values[label].prior));
      return row;
    }));
  profile.replaceChildren(visible,...details,history);
}

function drawDimensions(values) {
  const {intent,match,needs} = assess(values);
  const section = (title,items,empty) => {
    const block = create('div','','assessment-group');
    block.append(create('h4',title));
    if (!items.length) block.append(create('p',empty));
    for (const item of items) {
      const entry = create('div','','assessment-item');
      entry.append(create('strong',item.label),create('p',item.text),links(item.evidence));
      const field = values[item.label];
      if (phase === 'live' && field?.conflict && field.status === '待核实' && field.current) {
        const button = create('button','确认采用本次反馈','link');
        button.onclick = () => acceptFeedback(field);
        entry.append(button);
      }
      block.append(entry);
    }
    return block;
  };
  const dimensions = get('dimensions');
  const expanded = new Map([...dimensions.querySelectorAll('details')].map(node => [node.dataset.group,node.open]));
  const dimension = (title,...children) => {
    const detail = create('details');
    detail.dataset.group = title;
    detail.open = expanded.get(title) ?? true;
    detail.append(create('summary',title),...children);
    return detail;
  };
  const focus = (title,summary,ids = [],badge = '') => {
    const box = create('div','','assessment-focus');
    const heading = create('div','','focus-heading');
    heading.append(create('h3',title));
    if (badge) heading.append(create('span',badge,'badge update'));
    box.append(heading);
    if (summary) box.append(create('p',summary));
    box.append(links(ids));
    return box;
  };
  const detailStates = new Map([...dimensions.querySelectorAll('details')]
    .filter(node => node.dataset.assessmentDetail).map(node => [node.dataset.assessmentDetail,node.open]));
  const more = (key,...children) => {
    const detail = create('details','','assessment-more');
    detail.dataset.assessmentDetail = key;
    detail.open = detailStates.get(key) ?? false;
    detail.append(create('summary','查看研判详情'),...children);
    return detail;
  };
  const pendingLine = (prefix,items) => create('p',items.length ?
    prefix + ' · ' + items.slice(0,2).map(item => item.label).join('、') : '', 'assessment-pending');

  const status = intent.known.find(item => item.label === '求职状态');
  const attitude = intent.known.find(item => item.label === '对外部机会的态度');
  const willingness = intent.known.find(item => item.label === '跳槽意愿');
  const intentText = [willingness,attitude].filter(Boolean);
  const primaryIntent = status || willingness || attitude;
  const sortedPending = [...intent.pending].sort((a,b) =>
    Number(b.label === '跳槽时间窗口') - Number(a.label === '跳槽时间窗口'));

  const matchPoints = create('ul','','assessment-points');
  for (const [tone,items] of [['positive',match.known],['review',match.gaps.length ? match.gaps : match.verify.slice(0,1)]]) {
    for (const item of items) {
      const row = create('li','',tone);
      row.append(create('strong',tone === 'positive' ? item.label : item.label + ' · 待核实'),links(item.evidence));
      matchPoints.append(row);
    }
  }

  const priorities = ['期望Base地','团队氛围','出差接受度','职业发展','期望岗位'];
  const leads = priorities.flatMap(label => needs.known.filter(item => item.label === label)).slice(0,2);
  const featuredNeeds = leads.length ? leads : needs.known.slice(0,2);
  const signal = needs.signals[0];
  const needFocus = create('div','','need-focus');
  needFocus.append(create('h4','明确诉求'));
  if (featuredNeeds.length) {
    for (const item of featuredNeeds) {
      const line = create('div','','need-point');
      line.append(create('strong',item.label + ' · ' + item.text),links(item.evidence));
      needFocus.append(line);
    }
  } else needFocus.append(create('p','候选人尚未明确表达。'));
  if (signal) {
    const cue = create('div','','assessment-cue');
    cue.append(create('h4','潜在诉求 · 待核实'),create('strong',signal.label),links(signal.evidence));
    needFocus.append(cue);
  }
  const needPending = [...needs.pending].sort((a,b) => {
    const priority = label => ['期望薪酬','期望职级'].includes(label) ? 0 : 1;
    return priority(a.label) - priority(b.label);
  });

  dimensions.replaceChildren(
    dimension('意向 · Willingness',
      focus(primaryIntent?.text || '意向尚待了解',
        intentText.filter(item => item !== primaryIntent).map(item => item.text).join('；'),
        [...(primaryIntent?.evidence || []),...intentText.flatMap(item => item.evidence)],
        primaryIntent ? '已明确' : ''),
      pendingLine('待确认',sortedPending),
      more('intent',section('候选人反馈',intent.known,'通话中尚未确认。'),
        section('待确认事项',intent.pending,'相关意向已获得反馈。'))),
    dimension('匹配 · Fit',
      focus(match.known.some(item => item.label !== '岗位常驻深圳') ? '具备目标岗位相关经验' : '匹配仍需核实'),
      matchPoints,
      more('match',create('p',match.target),section('已知匹配依据',match.known,'目前还没有可引用的本次反馈。'),
        section('可能存在的差距',match.gaps,'暂未发现有原话支持的差距。'),
        section('待核实信息',match.verify,'当前列出的问题已获得反馈。'))),
    dimension('诉求 · Needs',needFocus,pendingLine('待补充',needPending),
      more('needs',section('明确诉求',needs.known,'候选人尚未明确表达。'),
        section('待核实的潜在线索',needs.signals,'当前没有待核实的潜在线索。'),
        section('尚未了解或仍待确认',needs.pending,'相关诉求已获得反馈。'))));

}

function drawCallSummary(values, suggestions) {
  const profile = Object.values(categories).flat().map(label => values[label])
    .filter(field => field.current && !['总从业年限','投行从业年限'].includes(field.label));
  const rows = [
    ['新增档案信息',profile.filter(field => !field.prior && field.status === '已确认').length],
    ['档案变更',profile.filter(field => field.prior && field.current !== field.prior).length,
      profile.filter(field => field.prior && field.current !== field.prior && field.status === '待核实').length],
    ['明确诉求',assess(values).needs.known.length],
    ['建议跟进',suggestions.length]
  ];
  get('outcomes').replaceChildren(...rows.map(([label,count,pending]) => {
    const tile = create('div','','outcome');
    tile.append(create('strong',String(count)),create('span',label));
    if (pending) tile.append(create('span',`${pending} 项待复核`));
    return tile;
  }));
  const changes = profile.filter(field => field.prior && field.current !== field.prior);
  const pending = changes.filter(field => field.status === '待核实');
  const confirmed = changes.filter(field => field.status === '已更新');
  const groups = [
    ['待复核的变更',pending],
    ['已确认的变更',confirmed]
  ].filter(([,items]) => items.length);
  get('archive-changes').replaceChildren(...(groups.length ? groups.map(([label,items]) => {
    const group = create('div','','result-change-group');
    group.append(create('h4',label),...items.map(field => fieldCard(field,true)));
    return group;
  }) : [create('p','本次未发现与历史档案不同的反馈。')]));
  get('follow-ups').replaceChildren(...(suggestions.length ? suggestions.map(item => {
    const row = create('div','','follow-up');
    row.append(create('span',item.question),links(item.evidence));
    return row;
  }) : [create('p','当前没有建议跟进项。')]));
}

function reasonFor(item) {
  if (item.context) return item.context;
  if (item.evidence.length) return '对话提到异地协作和频繁出差，可进一步了解它对候选人选择的影响。';
  return '此项在本次通话中还没有明确反馈。';
}

function drawSuggestions(items) {
  const target = get('suggestions');
  const expanded = [...target.querySelectorAll('details')].some(detail => detail.open);
  const display = (item,featured = false) => {
    const card = create('div','','question' + (featured ? ' primary-question' : ''));
    if (featured && featuredQuestion && featuredQuestion !== item.question) card.classList.add('question-changed');
    card.append(create('small',item.type),create('p',item.question,'spoken-question'),
      create('p',reasonFor(item),'question-context'),links(item.evidence));
    return card;
  };
  const [first,...rest] = items;
  target.replaceChildren(first ? display(first,true) : create('p','当前没有建议追问。'));
  featuredQuestion = first?.question || '';
  if (rest.length) {
    const alternatives = create('details','','alternatives');
    alternatives.open = expanded;
    alternatives.append(create('summary','其他备选追问'),...rest.map(item => display(item)));
    target.append(alternatives);
  }
}

function clock(seconds) {
  return [Math.floor(seconds / 60),seconds % 60].map(value => String(value).padStart(2,'0')).join(':');
}

function renderTimeline() {
  const total = script.length * lineDuration;
  const position = phase === 'post' && sampleIndex === script.length ? total : Math.max(0,sampleIndex - 1) * lineDuration;
  get('timeline').hidden = mode !== 'demo';
  get('play-progress').max = total;
  get('play-progress').value = position;
  get('play-time').textContent = `${clock(position)} / ${clock(total)}`;
}

function drawRecordText() {
  const sections = [];
  let section;
  for (const row of get('notes').value.split('\n')) {
    if (!row.trim()) continue;
    if (!section || /^[一二三四五六]、/.test(row)) {
      section = create('section','','record-section');
      sections.push(section);
      if (/^[一二三四五六]、/.test(row)) {
        section.append(create('h3',row));
        continue;
      }
    }
    const paragraph = create('p');
    for (const part of row.split(/(#\d+)/)) {
      const id = /^#(\d+)$/.exec(part);
      if (id && lines.some(line => line.id === Number(id[1]))) paragraph.append(links([Number(id[1])]));
      else paragraph.append(document.createTextNode(part));
    }
    section.append(paragraph);
  }
  get('record-text').replaceChildren(...sections);
}

function setRecordEditing(editing) {
  editingRecord = editing;
  get('notes').hidden = !editing;
  get('notes-label').hidden = !editing;
  get('record-text').hidden = editing;
  get('record-mode').textContent = editing ? '编辑模式' : '阅读模式';
  get('edit-record').textContent = editing ? '完成编辑' : '编辑';
  if (!editing) drawRecordText();
}

function render() {
  get('workbench').dataset.phase = phase;
  get('results').hidden = phase !== 'post';
  get('assist').hidden = phase !== 'live';
  get('candidate').hidden = phase === 'post';
  renderTimeline();
  for (const choice of ['demo','free']) {
    const button = get(choice + '-mode');
    button.classList.toggle('secondary',mode !== choice);
    button.setAttribute('aria-pressed',String(mode === choice));
  }
  get('playback').hidden = mode !== 'demo' || phase !== 'live';
  get('start').hidden = phase !== 'pre';
  get('finish').hidden = phase !== 'live';
  get('typing').hidden = phase !== 'live' || paused || mode !== 'demo';
  const state = phase === 'pre' ? '通话准备' : phase === 'post' ? '通话结束' : paused ? '已暂停' : '通话中';
  get('call-state').textContent = state;
  get('call-state').className = 'call-state' + (phase === 'live' && !paused ? ' on-air' : '');
  get('free-controls').hidden = mode !== 'free';
  get('start').textContent = mode === 'demo' ? '开始模拟通话' : '开始自由体验';
  get('pre-start').textContent = get('start').textContent;
  get('reset').textContent = mode === 'demo' ? '重新演示' : '重置会话';
  get('toggle').textContent = paused ? '继续' : '暂停';
  get('play-status').textContent = mode === 'demo'
    ? `${sampleIndex} / ${script.length} 句 · 预设剧本`
    : `${lines.length} 条发言 · 自由体验`;
  get('prepare').hidden = phase !== 'pre';
  get('call').hidden = phase !== 'live';
  get('record').hidden = phase !== 'post';
  get('settings').disabled = phase === 'post';
  get('workspace-title').textContent = {pre:'历史档案已加载',live:'通话转写',post:'沟通记录'}[phase];
  get('workspace-note').textContent = {
    pre:mode === 'demo' ? '一键播放 36 句预设对话，约 2 分 24 秒后自动生成沟通记录。' : '可手动输入、试播案例或启用浏览器麦克风。',
    live:mode === 'demo' ? '剧本提供对话与字段标注，右栏按已播内容运行规则。' : '案例、麦克风及手动输入均在对话中标明来源。',
    post:'核对六段草稿与原话，再编辑和复制。'
  }[phase];
  get('count').textContent = lines.length + ' 条发言';
  get('sample').disabled = sampleIndex >= samples.length || timer !== null;
  get('auto').disabled = sampleIndex >= samples.length && timer === null;
  get('auto').textContent = timer === null ? '自动播放' : '暂停播放';
  get('sample').textContent = sampleIndex >= samples.length ? '案例已播完' : `播放下一句（${sampleIndex}/${samples.length}）`;
  drawLines(get('transcript'),'line-');
  drawLines(get('review-lines'),'review-');
  const values = analyze(lines,reviews,classification);
  const candidate = ['姓名','当前公司','当前职级'].map(label => values[label]);
  get('candidate-name').textContent = candidate[0].current || candidate[0].prior;
  get('candidate-role').textContent = candidate.slice(1).map(field => field.current || field.prior).join(' · ');
  const conflicts = candidate.some(field => field.current && field.status === '待核实');
  get('candidate-status').textContent = '虚构案例 · ' + (conflicts ? '本次反馈待复核' : candidate.slice(1).every(field => field.current)
    ? '本次通话已确认' : '含历史档案信息');
  drawProfile(values);
  drawDimensions(values);
  const company = companyEvidence(lines);
  get('company').replaceChildren(...(company.length ? company.map(line => {
    const card = create('div','','field-card');
    card.append(create('p',line.text),links([line.id]));
    return card;
  }) : [create('p','待候选人补充')]));
  const suggestions = questions(values);
  drawSuggestions(suggestions);
  if (phase === 'post') drawCallSummary(values,suggestions);
}

function addLine(speaker,text,source,annotations,tag,refresh = true) {
  if (phase !== 'live') return;
  const seconds = (sampleIndex - 1) * lineDuration;
  const time = source === '预设剧本'
    ? clock(seconds)
    : new Date().toLocaleTimeString('zh-CN',{hour12:false});
  lines.push({id:lines.length + 1,speaker,text,source,annotations,tag,time});
  if (!refresh) return;
  freshLine = lines.length;
  render();
  freshLine = 0;
  if (followTranscript) get('transcript').scrollTop = get('transcript').scrollHeight;
}

function stopPlayback() {
  if (timer !== null) clearTimeout(timer);
  timer = null;
}
function nextSample() {
  if (sampleIndex >= samples.length) return;
  const [speaker,text] = samples[sampleIndex++];
  if (sampleIndex >= samples.length) stopPlayback();
  addLine(speaker,text,'案例模拟');
}

function cancelSpeech() {
  window.speechSynthesis?.cancel();
}

function speak(speaker,text) {
  if (!get('sound').checked || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
  cancelSpeech();
  const utterance = new window.SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis.getVoices().filter(voice => /^zh/i.test(voice.lang) && voice.localService);
  const voice = voices[speaker === '顾问' ? 0 : 1] || voices[0];
  if (!voice) return;
  utterance.voice = voice;
  utterance.pitch = speaker === '顾问' ? 1.12 : 0.9;
  utterance.rate = Math.min(2.5,Number(get('speed').value) * 1.15);
  window.speechSynthesis.speak(utterance);
}

function queueDemo() {
  stopPlayback();
  timer = setTimeout(() => {
    timer = null;
    if (sampleIndex === script.length) finishCall();
    else playDemoLine();
  }, lineDuration * 1000 / Number(get('speed').value));
}

function playDemoLine() {
  const [speaker,text,annotations,tag] = script[sampleIndex++];
  addLine(speaker,text,'预设剧本',annotations,tag);
  speak(speaker,text);
  queueDemo();
}

get('toggle').onclick = () => {
  paused = !paused;
  if (paused) {
    stopPlayback();
    cancelSpeech();
  } else queueDemo();
  render();
};
get('speed').onchange = () => {
  if (phase === 'live' && mode === 'demo' && !paused) queueDemo();
};
get('sound').disabled = !window.speechSynthesis || !window.SpeechSynthesisUtterance;
if (get('sound').disabled) get('sound').parentElement?.setAttribute('title','当前浏览器不提供模拟语音');
get('sound').onchange = () => {
  get('sound-label').textContent = get('sound').checked ? '模拟语音开启' : '模拟语音静音';
  if (!get('sound').checked) cancelSpeech();
};
get('skip').onclick = () => {
  while (sampleIndex < script.length) {
    const [speaker,text,annotations,tag] = script[sampleIndex++];
    addLine(speaker,text,'预设剧本',annotations,tag,false);
  }
  finishCall();
};

function stopMic() {
  if (!recognition) return;
  const active = recognition;
  recognition = null;
  active.abort();
  get('mic').textContent = '启动麦克风';
}

get('mic').onclick = () => {
  if (recognition) {
    recognition.stop();
    get('mic').disabled = true;
    return;
  }
  if (!get('consent').checked) {
    get('mic-status').textContent = '请先确认授权和语音服务处理方式。';
    return;
  }
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    get('mic-status').textContent = '此浏览器环境不支持语音识别，可继续手动输入。';
    return;
  }
  const active = new SpeechRecognition();
  recognition = active;
  active.lang = 'zh-CN';
  active.continuous = true;
  active.interimResults = true;
  active.onresult = event => {
    if (recognition !== active || phase !== 'live') return;
    const interim = [];
    for (let index = event.resultIndex; index < event.results.length; index++) {
      const result = event.results[index];
      const text = result[0].transcript.trim();
      if (text && result.isFinal) addLine(get('speaker').value,text,'麦克风识别');
      else if (text) interim.push(text);
    }
    get('mic-status').textContent = interim.length ? '识别中 · ' + interim.join(' ') : '麦克风正在监听。';
  };
  active.onerror = event => {
    if (recognition === active) get('mic-status').textContent = `语音识别失败（${event.error}）。可手动输入。`;
  };
  active.onend = () => {
    if (recognition !== active) return;
    recognition = null;
    get('mic').disabled = false;
    get('mic').textContent = '启动麦克风';
    if (!get('mic-status').textContent.startsWith('语音识别失败')) get('mic-status').textContent = '麦克风已停止。';
  };
  try {
    active.start();
    get('mic').textContent = '停止麦克风';
    get('mic-status').textContent = '正在启动麦克风。';
  } catch {
    recognition = null;
    get('mic-status').textContent = '麦克风无法启动。可手动输入。';
  }
};

get('consent').onchange = () => {
  if (get('consent').checked) return;
  stopMic();
  get('mic').disabled = false;
  get('mic-status').textContent = '麦克风已停用。';
};
get('transcript').onscroll = () => {
  const list = get('transcript');
  followTranscript = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
  get('latest').hidden = followTranscript;
};
get('latest').onclick = () => {
  followTranscript = true;
  get('transcript').scrollTop = get('transcript').scrollHeight;
  get('latest').hidden = true;
};
get('start').onclick = () => {
  phase = 'live';
  if (mode === 'demo') playDemoLine();
  else {
    render();
    get('utterance').focus();
  }
};
get('pre-start').onclick = () => get('start').onclick();
get('input').onsubmit = event => {
  event.preventDefault();
  const text = get('utterance').value.trim();
  if (!text) return;
  addLine(get('speaker').value,text,'手动输入');
  get('utterance').value = '';
  get('utterance').focus();
};
get('sample').onclick = nextSample;
get('auto').onclick = () => {
  if (timer !== null) {stopPlayback(); render(); return;}
  const tick = () => {
    nextSample();
    if (sampleIndex < samples.length) timer = setTimeout(tick,1500);
  };
  timer = setTimeout(tick,1500);
  nextSample();
};
function finishCall() {
  cancelSpeech();
  stopPlayback();
  stopMic();
  phase = 'post';
  generatedRecord = makeRecord(analyze(lines,reviews,classification));
  get('notes').value = generatedRecord;
  get('evidence-panel').hidden = true;
  setRecordEditing(false);
  render();
  get('workspace-title').focus();
}
get('finish').onclick = () => {
  if (get('utterance').value.trim() && !confirm('输入框还有未加入对话的文本。继续结束通话？')) return;
  finishCall();
};
get('review').onclick = () => {
  const panel = get('evidence-panel');
  panel.hidden = !panel.hidden;
  if (!panel.hidden) panel.scrollIntoView({block:'start'});
};
get('edit-record').onclick = () => {
  setRecordEditing(!editingRecord);
  if (editingRecord) get('notes').focus();
};
get('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(get('notes').value);
    get('status').textContent = '已复制当前编辑后的记录。';
  } catch {
    setRecordEditing(true);
    get('notes').focus();
    get('notes').select();
    get('status').textContent = '已选中记录，可使用系统复制快捷键。';
  }
};
get('settings').onclick = () => {
  get('schema').value = Object.entries(classification).map(([group,directions]) => group + ' | ' + directions.join('，')).join('\n');
  get('config-error').textContent = '';
  get('config').showModal();
};
get('cancel').onclick = () => get('config').close();
get('config-form').onsubmit = event => {
  event.preventDefault();
  const rows = get('schema').value.trim().split(/\n/).filter(row => row.trim());
  const next = Object.create(null);
  for (const [index,row] of rows.entries()) {
    const parts = row.split('|').map(part => part.trim());
    const [group,directions] = parts;
    if (parts.length !== 2 || !group || Object.hasOwn(next,group)) {
      get('config-error').textContent = `第 ${index + 1} 行格式有误或分类名称重复。`;
      return;
    }
    next[group] = directions.split(/[,，]/).map(word => word.trim()).filter(Boolean);
  }
  if (!Object.keys(next).length) {
    get('config-error').textContent = '请至少保留一个分类。';
    return;
  }
  classification = next;
  get('config').close();
  render();
};
function resetCall() {
  cancelSpeech();
  paused = false;
  followTranscript = true;
  freshLine = 0;
  featuredQuestion = '';
  get('latest').hidden = true;
  stopPlayback();
  stopMic();
  phase = 'pre';
  lines = [];
  reviews = Object.create(null);
  sampleIndex = 0;
  for (const id of ['notes','utterance']) get(id).value = '';
  get('speaker').selectedIndex = 0;
  get('consent').checked = false;
  get('mic').disabled = false;
  get('mic-status').textContent = '';
  get('status').textContent = '';
  get('evidence-panel').hidden = true;
  generatedRecord = '';
  setRecordEditing(false);
  render();
}

function confirmReset() {
  return !(lines.length || phase === 'post' || get('utterance').value.trim()) || confirm('清除当前对话和记录？');
}
get('reset').onclick = () => {
  if (mode === 'free' && !confirmReset()) return;
  resetCall();
  if (mode === 'demo') get('start').onclick();
};
for (const choice of ['demo','free']) {
  get(choice + '-mode').onclick = () => {
    if (choice === mode || !confirmReset()) return;
    mode = choice;
    resetCall();
  };
}
window.addEventListener('pagehide',() => {stopPlayback(); stopMic(); cancelSpeech();});
render();
