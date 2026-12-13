import {adoption} from './demo.mjs';
export const groups = ['意向','匹配','诉求'];
export const categories = {
  '基本信息':'姓名 年龄',
  '教育背景':['本科','硕士','博士'].flatMap(level => ['院校','专业','入学时间','毕业时间'].map(field => level + field)),
  '从业经历':'首次从业时间 总从业年限 进入投行时间 投行从业年限 跨行业经历',
  '任职信息':'当前公司 是否仍在原公司 入职时间 跳槽时间 当前职级',
  '薪酬信息':'基本薪资 奖金 年度总包',
  '业务信息':'所在部门 行业组原名 标准行业组 细分方向 业务类型 项目经历',
  '地理信息':'个人Base地 团队核心Base地 直属领导Base地 出差频率 家乡 长期定居地',
  '联系方式':'手机号 微信号 手机号能否添加微信'
};
for (const key of Object.keys(categories)) {
  if (typeof categories[key] === 'string') categories[key] = categories[key].split(' ');
}
export const profileFields = Object.values(categories).flat();
export const defaults = {
  意向:['跳槽意愿','当前工作满意度','求职状态','跳槽时间窗口','对外部机会的态度'],
  匹配:['教育背景','从业年限','当前职级','行业组原名','项目经历','目标岗位要求'],
  诉求:['期望薪酬','期望职级','期望机构','期望Base地','职业发展','团队氛围','工作强度','出差接受度','期望岗位']
};
export const taxonomy = {
  TMT:['半导体','软件','互联网'], 医疗健康:['创新药','医疗器械'], 高端制造:['机器人','工业自动化'],
  新能源:['储能','光伏'], 能源化工:['石油化工'], 大消费:['消费品'], 金融:['证券'],
  基础设施与房地产:['基础设施','房地产'], 综合行业组:[], 其他:[]
};
export const target = '宁岭证券 · 投行高级经理（虚构）。岗位要求：有硬科技 IPO 执行及问询回复经验，能够独立协调中介机构，岗位 Base 深圳。';
export const history = {
  姓名:'林予衡', 年龄:'32岁', 本科院校:'星阙大学（虚构）', 本科专业:'金融学', 本科入学时间:'2012-09', 本科毕业时间:'2016-06',
  首次从业时间:'2016-07', 进入投行时间:'2018-08', 跨行业经历:'曾任企业财务分析',
  当前公司:'岑海证券（虚构）', 入职时间:'2018-08', 当前职级:'经理', 所在部门:'投资银行部',
  行业组原名:'硬科技组', 标准行业组:'TMT', 细分方向:'半导体', 业务类型:'IPO、再融资',
  个人Base地:'上海', 团队核心Base地:'上海', 直属领导Base地:'上海', 出差频率:'每月约一次'
};
export const samples = [
  ['顾问','您好，我想了解您近期的岗位变化以及对新机会的考虑。'],
  ['候选人','当前公司：岑海证券（虚构）；是否仍在原公司：是；当前职级：高级经理；首次从业时间：2016-07；进入投行时间：2018-08。'],
  ['候选人','我个人 Base 在深圳，但团队核心成员 Base 在上海，直属领导也在上海。过去一年长期出差。'],
  ['顾问','您怎么看待当前的工作安排？近期有主动看机会吗？'],
  ['候选人','跳槽意愿：开放了解；当前工作满意度：认可项目机会，异地协作体验还需观察；求职状态：被动看机会；跳槽时间窗口：项目申报后两三个月；对外部机会的态度：愿意先了解职责和团队安排。'],
  ['候选人','本科院校：星阙大学（虚构）；本科专业：金融学；行业组原名：硬科技组；细分方向：半导体；业务类型：IPO、再融资；项目经历：参与两单半导体 IPO，负责尽调及问询回复，其中一单独立协调会计师和律师。'],
  ['顾问','这个机会常驻深圳，偏硬科技 IPO 执行。您最看重什么？'],
  ['候选人','期望Base地：深圳；期望职级：高级经理；职业发展：希望能主导项目；出差接受度：可接受项目关键阶段短期出差；期望薪酬：希望先了解奖金机制。'],
  ['顾问','我会先核实项目分工和团队安排，再约您沟通。']
];
const derived = ['总从业年限','投行从业年限','教育背景','从业年限','目标岗位要求'];

export function tenure(start, today = new Date()) {
  const match = /^(\d{4})[-年](\d{1,2})(?:月)?$/.exec(start || '');
  if (!match || +match[2] < 1 || +match[2] > 12) return '';
  const months = (today.getFullYear() - Number(match[1])) * 12 + today.getMonth() + 1 - Number(match[2]);
  return months < 0 ? '' : `${Math.floor(months / 12)}年${months % 12}个月`;
}

const basePattern = '([\\u4e00-\\u9fff]{2,8}?)(?=[，。；、,;\\s]|$)';
const natural = [
  ['个人Base地', new RegExp('(?:我个人|我目前|我)\\s*Base\\s*(?:在|是)?\\s*' + basePattern,'i')],
  ['团队核心Base地', new RegExp('团队核心(?:成员)?\\s*Base\\s*(?:在|是)?\\s*' + basePattern,'i')],
  ['直属领导Base地', new RegExp('直属领导\\s*(?:Base\\s*)?(?:也)?(?:在|是)\\s*' + basePattern,'i')],
  ['出差频率', /((?:长期|频繁|经常)出差|每月(?:出差)?[一二三四五六七八九十两\d]+次)/]
];

export function analyze(lines, reviews = {}, classification = taxonomy, now = new Date()) {
  const fields = [...new Set([...profileFields,...Object.values(defaults).flat()])];
  const values = Object.fromEntries(fields.map(label => [label,{label,prior:history[label],evidence:[]}]));
  for (const line of lines.filter(line => line.speaker === '候选人')) {
    const found = new Map(Object.entries(line.annotations || {}).filter(([name]) => Object.hasOwn(values,name)));
    for (const part of line.text.split(/[；;\n]/)) {
      const pair = /^\s*([^:：]+)\s*[:：]\s*(.+?)\s*[。]?\s*$/.exec(part);
      const name = pair?.[1].trim().replace(/\s/g,'');
      const value = pair?.[2];
      if (Object.hasOwn(values,name) && !derived.includes(name) && !/^(未知|不确定|待确认|待补充|待核实)$/.test(value)) found.set(name,value);
    }
    for (const [name,pattern] of natural) {
      const match = pattern.exec(line.text);
      if (match && !found.has(name)) found.set(name,match[1]);
    }
    if (found.has('细分方向') && !found.has('标准行业组')) {
      const matches = Object.entries(classification).filter(([,directions]) => directions.includes(found.get('细分方向')));
      if (matches.length === 1) found.set('标准行业组',matches[0][0]);
    }
    for (const [name,value] of found) values[name].evidence.push({line:line.id,value,tag:line.tag});
  }
  for (const field of Object.values(values)) {
    const latest = field.evidence.at(-1);
    const review = reviews[field.label];
    const accepted = latest && review?.line === latest.line && review.value === latest.value && review.accepted;
    field.current = latest?.value;
    field.conflict = !!latest && ((!!field.prior && latest.value !== field.prior) ||
      field.evidence.some(item => item.value !== latest.value));
    field.status = latest
      ? (field.conflict ? (accepted ? '已更新' : '待核实') : '已确认')
      : (field.prior ? '待核实' : '待补充');
  }
  for (const [label,source] of [['总从业年限','首次从业时间'],['投行从业年限','进入投行时间']]) {
    const date = values[source];
    Object.assign(values[label],{
      prior:tenure(date.prior,now),current:tenure(date.current,now),
      evidence:date.evidence,conflict:date.conflict,
      status:tenure(date.current,now) ? date.status : tenure(date.prior,now) || date.current ? '待核实' : '待补充'
    });
  }
  const education = profileFields.filter(field => /院校|专业|毕业时间|入学时间/.test(field)).map(field => values[field]);
  const years = [values['总从业年限'],values['投行从业年限']];
  for (const [label,parts] of [['教育背景',education],['从业年限',years]]) {
    const picked = parts.filter(field => field.current);
    Object.assign(values[label],{
      current:picked.map(field => field.label + ' ' + field.current).join('，'),
      evidence:picked.flatMap(field => field.evidence),
      status:picked.length ? (picked.some(field => field.status === '待核实') ? '待核实' : '已确认') :
        (parts.some(field => field.prior) ? '待核实' : '待补充')
    });
  }
  values['目标岗位要求'].current = target;
  values['目标岗位要求'].status = '已确认';
  return values;
}

export function potential(values) {
  const keys = ['个人Base地','团队核心Base地','直属领导Base地','出差频率'];
  const [personal,team,leader,travel] = keys.map(key => values[key].current);
  if (!personal || !team || !leader || personal === team || personal === leader ||
      !/长期|频繁|经常/.test(travel || '')) return [];
  return [{
    label:'异地管理与高频出差可能影响职业选择',
    confirmed:values.团队氛围.evidence.some(item => item.tag === '确认异地协作诉求'),
    question:personal === '深圳' && team === '上海' && leader === '上海' ? adoption :
      `您在${personal}，团队在${team}、直属领导在${leader}。异地协作与${travel}对您选择机会有什么影响？`,
    evidence:[...new Set(keys.map(key => values[key].evidence.at(-1).line))]
  }];
}

export function assess(values) {
  const evidence = field => field.evidence.slice(-1).map(item => item.line);
  const item = (label,text,ids = []) => ({label,text,evidence:ids});
  const fromField = field => item(field.label,field.current,evidence(field));
  const fields = names => names.map(name => values[name]);
  const pending = list => list.filter(field => !field.current || field.status === '待核实')
    .map(field => field.current ? fromField(field) : item(field.label,'尚未在本次沟通中确认。'));

  const intent = fields(defaults.意向);
  const needs = fields(defaults.诉求);
  const intentKnown = intent.filter(field => field.current && field.status !== '待核实').map(fromField);
  const needsKnown = needs.filter(field => field.current && field.status !== '待核实').map(fromField);

  const known = [];
  const gaps = [];
  const verify = [];
  const project = values.项目经历;
  const projectText = project.current || '';
  const projectIds = evidence(project);
  const negated = /没做|没有|未曾|未做|不负责|不涉及|无经验|没有独立|并未/.test(projectText);
  const execution = /IPO/i.test(projectText) && /半导体|芯片|硬科技/.test(projectText) &&
    /牵头|负责/.test(projectText) && /问询回复/.test(projectText);
  const independent = /独立协调/.test(projectText) && /中介|会计师|律师/.test(projectText);
  if (execution && !negated && project.status !== '待核实') {
    known.push(item('硬科技 IPO 与问询回复',projectText,projectIds));
  } else {
    verify.push(item('硬科技 IPO 执行',projectText ? '结合该项目核实候选人亲自负责的环节与问询回复经验。' :
      '还没有本次项目反馈，需了解代表项目与本人分工。',projectIds));
  }
  if (independent && !negated && project.status !== '待核实') {
    known.push(item('独立协调中介',projectText,projectIds));
  } else if (projectText && /对接|协调|会计师|律师/.test(projectText) && !independent) {
    gaps.push(item('独立协调的职责边界','已提到对接或协调中介，仍需核实是否独立安排分工、推动交付。',projectIds));
  } else {
    verify.push(item('独立协调中介','询问是否独立负责过中介协调，请候选人举例。',projectIds));
  }
  const base = values.期望Base地;
  if (base.current) {
    if (base.status === '待核实') verify.push(fromField(base));
    else if (/^(?:只考虑)?深圳[。市]?$/.test(base.current)) {
      known.push(item('岗位常驻深圳','候选人本次明确希望常驻深圳。',evidence(base)));
    } else if (/^(?:只考虑|仅考虑)(?!深圳)/.test(base.current) && !base.current.includes('深圳')) {
      gaps.push(item('工作城市可能不一致','岗位常驻深圳，需确认候选人是否愿意考虑。',evidence(base)));
    } else verify.push(item('深圳常驻接受度','已获得城市偏好，可进一步确认是否接受岗位常驻深圳。',evidence(base)));
  } else {
    const currentBase = values.个人Base地;
    verify.push(item('深圳常驻接受度','当前办公地点可供参考，还需确认下一份工作的城市偏好。',evidence(currentBase)));
  }
  const role = values.当前职级;
  if (role.status === '待核实') verify.push(item('当前职级',role.current
    ? '历史档案为' + role.prior + '，本次反馈为' + role.current + '，需复核。'
    : '历史档案为' + role.prior + '，本次尚未确认。',evidence(role)));

  const signals = potential(values).filter(signal => !signal.confirmed)
    .map(signal => item(signal.label,'可追问这段经历是否影响下一步选择。',signal.evidence));
  return {
    intent:{known:intentKnown,pending:pending(intent)},
    match:{target,known,gaps,verify},
    needs:{known:needsKnown,signals,pending:pending(needs)}
  };
}

const checkPrompts = {
  团队核心Base地: '您平时配合最多的几位同事，主要在哪个城市办公？',
  直属领导Base地: '您直接汇报的那位负责人，平时主要在哪儿办公？',
  当前公司: '我确认一下，您现在还在原来的公司，还是已经换了平台？',
  行业组原名: '您现在主要跟哪个组做项目？团队内部一般怎么称呼这个组？',
  年度总包: '刚才提到的总包，是去年实际拿到的，还是按今年预计的奖金算的？'
};

const missingPrompts = {
  跳槽意愿:'您最近有在看机会吗？如果有合适的团队，愿意先聊一聊吗？',
  当前工作满意度:'现在这份工作，您觉得做得最舒服的地方是什么？有什么是想改变的？',
  求职状态:'最近有在和其他团队接触吗？大概聊到哪一步了？',
  跳槽时间窗口:'如果遇到合适的机会，您大概什么时候方便考虑变动？',
  对外部机会的态度:'如果我给您介绍一个新机会，您想先了解哪方面？',
  教育背景:'您大学是在哪儿读的？当时学的是什么专业？',
  从业年限:'您是哪年开始工作的？是从第一份工作就做投行吗？',
  当前职级:'您现在在团队里是什么职级？',
  行业组原名:'您现在主要在哪个组，平时看哪些赛道？',
  项目经历:'能挑一个您做得比较深的项目聊聊吗？您当时主要负责哪一块？',
  期望薪酬:'如果其他条件合适，您希望新机会的总包大概在哪个区间？',
  期望职级:'下一份工作，您希望平级过去，还是想往上走一步？',
  期望机构:'机构类型上，您更倾向哪一类平台？',
  期望Base地:'您希望下一份工作常驻哪里？还有哪些城市会考虑？',
  职业发展:'下一份工作，您最想多做哪一块？',
  团队氛围:'您跟什么样的负责人和团队配合起来更舒服？',
  工作强度:'项目忙的时候，什么样的节奏您觉得可以长期接受？',
  出差接受度:'如果项目需要出差，怎样的频率您比较能接受？',
  期望岗位:'下一步您最想看哪类岗位？'
};

export function questions(values) {
  const deep = potential(values).filter(item => !item.confirmed).map(item => ({...item,type:'顺着聊'}));
  const checks = Object.values(values).filter(field => field.conflict && field.status === '待核实' && !derived.includes(field.label)).map(field => {
    let question = checkPrompts[field.label];
    if (field.label === '当前职级') question = `我确认一下，您现在是${field.current}，对吗？大概是什么时候调整的？`;
    if (field.label === '个人Base地') question = `我确认一下，您平时主要在${field.current}办公，对吗？`;
    if (field.label === '出差频率') question = `您刚提到现在是“${field.current}”。拿上个月举例，大概跑了几趟？`;
    return {
      type:'核对一下',
      context:`${field.label} · ${field.prior ? '档案里写的是 ' + field.prior + '，' : ''}刚才听到的是 ${field.current}`,
      question:question || `这块我再跟您核对一下。您刚才说的是“${field.current}”，我理解得对吗？`,
      evidence:[...new Set(field.evidence.map(item => item.line))]
    };
  });
  const missing = groups.flatMap(group => defaults[group].filter(label => !values[label].current).slice(0,1))
    .map(label => ({type:'还可以问',context:label,question:missingPrompts[label],evidence:[]}));
  return [...deep,...checks.slice(0,4),...missing];
}

export function companyEvidence(lines) {
  return lines.filter(line => line.speaker === '候选人' && /当前公司|我们公司|所在部门|团队核心/.test(line.text));
}

export function makeRecord(values) {
  const evidence = field => [...new Set(field.evidence.map(item => '#' + item.line))].join('、');
  const summarize = label => {
    const field = values[label];
    if (!field.current) return label + '：' + (field.prior ? '历史资料待核实' : '待补充');
    if (field.status === '待核实') return label + '：待核实（本次反馈 ' + field.current + (evidence(field) ? '，原话 ' + evidence(field) : '') + '）';
    return label + '：' + field.current + (evidence(field) ? '（原话 ' + evidence(field) + '）' : '');
  };
  const updates = Object.values(values).filter(field => field.current && field.evidence.length && !derived.includes(field.label));
  return ['投行猎头沟通记录｜顾问审核草稿',
    '', '一、基本情况', ...['姓名','当前公司','当前职级','个人Base地','总从业年限','投行从业年限'].map(summarize),
    '', '二、意向', ...defaults.意向.map(summarize),
    '', '三、匹配', ...defaults.匹配.map(summarize), ...['标准行业组','细分方向','业务类型'].map(summarize),
    '', '四、诉求', '明确诉求（候选人本次表达，待核实项单独标记）', ...defaults.诉求.map(summarize),
    '待核实的潜在诉求', ...(potential(values).filter(item => !item.confirmed).map(item => item.label + '（原话 ' + item.evidence.map(id => '#' + id).join('、') + '）') || []),
    ...(potential(values).some(item => !item.confirmed) ? [] : ['本次未发现有原话支持的线索。']),
    '', '五、本次人才信息更新', ...(updates.length ? updates.map(field =>
      `${field.label}｜历史：${field.prior || '空'}｜本次：${field.current}｜${field.status}｜原话 ${evidence(field)}`) : ['本次没有采集到人才信息更新。']),
    '', '六、后续跟进事项', ...questions(values).map(item => '建议：' + item.question), '顾问补充：'].join('\n');
}
