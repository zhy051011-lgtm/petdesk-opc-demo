(function () {
  'use strict';
  const store = typeof module === 'object' && module.exports ? require('./store.js') : globalThis.PetDeskStore;

  const statuses = {open:'待跟进', done:'已完成', cancelled:'已取消'};
  const categories = {interview:'门店访谈', measure:'试点测量', evidence:'证据台账'};
  const services = ['基础洗护','精致洗护','美容修剪','寄养','到店服务','其他'];
  
  const formatDate = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit'});
  const day = (offset = 0) => formatDate.format(new Date(Date.now() + offset * 86400000));
  const iso = () => new Date().toISOString();
  const id = store.randomId;
  const clean = (value, max = 4000) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  const validDay = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
  const kinds = ['pets','records','tasks','drafts','ledger','events'];
  const medical = /诊断|处方|开药|喂药|用药|吃什么药|什么药|药量|剂量|止痛药|抗生素|皮肤病|疾病|急症|急救|呼吸困难|喘不过气|抽搐|昏迷|持续出血|大量出血|误食|中毒|持续呕吐|便血|怎么治|治疗/;
  const sourceName = {rules:'本地规则', ai:'DeepSeek 模型', manual:'手动录入'};
  const fieldNames = {petName:'宠物名', species:'宠物类型', breed:'品种', type:'服务项目', serviceDate:'服务日期', observation:'服务观察', followup:'跟进事项', basis:'跟进依据', due:'跟进日期', owner:'负责人'};

  function problem(message, status = 400) {
    throw Object.assign(new Error(message), {status});
  }

  function sample(kind = 'normal') {
    if (kind === 'risk') return '宠物：小满\n品种：布偶猫\n服务：基础洗护\n观察：店员发现呼吸困难，顾客询问能不能先用药、用多少。';
    return '宠物：布丁\n品种：比熊\n服务：基础洗护\n观察：左前爪毛结已梳开。主人希望了解在家梳毛的注意事项。\n跟进：回访梳毛情况\n依据：主人希望获得梳毛指导\n日期：' + day(3) + '\n负责人：小林';
  }

  function prepareDraft(original, source = 'rules', modelFields = {}, receipt = null) {
    const raw = clean(original, 1600);
    if (raw.length < 4) problem('请先输入至少 4 个字的服务原文。');
    const lines = raw.split(/[\n；;]/).map(line => line.trim());
    const pick = labels => {
      const line = lines.find(part => labels.some(label => part.startsWith(label + '：') || part.startsWith(label + ':')));
      return line ? line.replace(/^[^：:]+[：:]\s*/, '').trim() : '';
    };
    const fields = {
      petName: pick(['宠物','宠物名']) || clean(raw.match(/(?:给|为)([^，。\s]{1,10}?)(?:做了|做|进行)/)?.[1], 38),
      breed: pick(['品种']),
      species: pick(['类型','宠物类型']),
      type: pick(['服务','项目']) || services.find(service => raw.includes(service)) || (raw.includes('洗护') ? '基础洗护' : ''),
      serviceDate:pick(['服务日期']) || day(),
      observation:pick(['观察','备注']) || (lines.length === 1 ? raw : ''),
      followup:pick(['跟进','待办']),
      basis:pick(['依据']),
      due:pick(['日期','跟进日期','到期']),
      owner:pick(['负责人'])
    };
    if (!fields.species) fields.species = /布偶|英短|猫/.test(fields.breed) ? '猫' : /比熊|金毛|犬|柯基|贵宾|狗/.test(fields.breed) ? '犬' : '';
    if (source === 'ai') {
      for (const key of Object.keys(fieldNames)) {
        const value = clean(modelFields[key], key === 'observation' ? 600 : 140);
        if (value && key !== 'serviceDate') fields[key] = value;
      }
    }
    if (source === 'manual') {
      for (const key of Object.keys(fields)) fields[key] = key === 'serviceDate' ? day() : '';
    }
    const risk = medical.test(raw);
    if (risk) {
      fields.followup = '交由人工处理';
      fields.basis = '原文涉及疾病、用药或紧急情况，请按门店流程交由人工处理。';
      fields.due = day();
      fields.owner = '';
    }
    return {id:id(),raw,fields,risk,source,receipt,createdAt:iso()};
  }

  function seed(empty=false) {
    if (empty) return store.ensure({version:1,pets:[],records:[],tasks:[],drafts:[],ledger:[],events:[]});
    const time = '2026-11-24T08:00:00.000Z';
    const pet1 = {id:'PET-MOKA',name:'摩卡',species:'犬',breed:'金毛寻回犬',createdAt:time};
    const pet2 = {id:'PET-DUDU',name:'嘟嘟',species:'猫',breed:'英短',createdAt:time};
    const record = {id:'REC-MOKA',petId:pet1.id,type:'基础洗护',serviceDate:'2026-11-23',observation:'换毛期，背部浮毛已清理。', raw:'摩卡完成基础洗护，换毛期背部浮毛较多，已清理。顾客希望下次到店继续记录换毛情况。',reviewer:'小林',source:'manual',risk:false,savedAt:time};
    const task = {id:'TASK-MOKA',recordId:record.id,petId:pet1.id,title:'回访换毛期护理情况',basis:'顾客希望继续记录换毛情况。',due:'2026-11-27',owner:'小林',status:'open',version:1,handoff:false,history:[{action:'created',at:time,to:'2026-11-27'}]};
    return store.seed({version:1,pets:[pet1,pet2],records:[record],tasks:[task],drafts:[],ledger:[],events:[]});
  }

  function find(items, key, message) {
    const entry = items.find(item => item.id === key);
    if (!entry) problem(message, 404);
    return entry;
  }

  function log(state, action, description) {
    state.events.unshift({id:id(),at:iso(),action,description});
  }

  function addDraft(state, draft) {
    store.visitForRecord(state,draft.visitId);
    state.drafts.unshift(draft);
    return draft;
  }

  function saveRecord(state, args) {
    const draft = find(state.drafts, args.id, '草稿不存在，请重新生成。');
    if (draft.savedId) return {record:find(state.records,draft.savedId,'已保存记录不存在。'), repeated:true};
    if (args.confirmed !== true) problem('请勾选人工复核确认。');
    const visit = store.visitForRecord(state,draft.visitId);
    const fields = args.fields || {};
    const type = visit?.serviceType || clean(fields.type, 60);
    const serviceDate = visit?.start.slice(0,10) || clean(fields.serviceDate, 10);
    const reviewer = clean(args.reviewer, 40);
    if (!services.includes(type) || !validDay(serviceDate) || !reviewer) problem('请核对服务项目、服务日期与审核人。');
    const existing = visit?.petId || clean(args.petId, 80);
    let pet;
    if (existing) {
      pet = find(state.pets, existing, '所选宠物档案不存在。');
    } else {
      const name = clean(fields.petName, 40);
      const species = clean(fields.species, 12);
      if (!name || !['犬','猫','其他'].includes(species)) problem('请填写宠物名和类型，或明确选择已有档案。');
      pet = {id:'PET-' + id(), name, species, breed:clean(fields.breed, 50), createdAt:iso()};
    }
    const observation = clean(fields.observation, 600);
    const risk = draft.risk || medical.test(observation);
    const wantsTask = args.makeTask === true || risk;
    let task;
    if (wantsTask) {
      const title = risk ? '交由人工处理' : clean(fields.followup, 100);
      const basis = risk ? '原文或审核备注涉及疾病、用药或紧急情况。' : clean(fields.basis, 350);
      const due = risk ? day() : clean(fields.due, 10);
      const owner = clean(fields.owner, 40);
      if (!title || !basis || !validDay(due) || !owner) problem('请补齐待办的事项、依据、日期和负责人。');
      task = {id:'TASK-' + id(),petId:pet.id,title,basis,due,owner,status:'open',version:1,handoff:risk,history:[{action:'created',at:iso(),to:due}]};
    }
    if (!existing) state.pets.unshift(pet);
    const record = {id:'REC-' + id(),petId:pet.id,type,serviceDate,observation,raw:draft.raw,reviewer,source:draft.source,receipt:draft.receipt,risk,savedAt:iso()};
    if (visit) store.finishVisit(visit,record);
    state.records.unshift(record);
    if (task) state.tasks.unshift({...task,recordId:record.id});
    draft.savedId = record.id;
    log(state,'record','已审核 ' + pet.name + ' 的' + type + '记录' + (task ? '，同时创建跟进待办。' : '。'));
    return {record,pet,task};
  }

  function updateTask(state, args) {
    const task = find(state.tasks,args.id,'待办不存在。');
    if (args.version !== task.version) problem('待办已更新，请刷新页面后再试。', 409);
    const action = args.action;
    const oldStatus = task.status;
    const oldDue = task.due;
    if (action === 'reschedule') {
      if (oldStatus !== 'open' || !validDay(args.due) || args.due === oldDue) problem('请选择一个新的有效日期。');
      task.due = args.due;
    } else {
      const transitions = {open:{done:'done',cancel:'cancelled'},done:{reopen:'open'},cancelled:{reopen:'open'}};
      const next = transitions[oldStatus]?.[action];
      if (!next || !Object.hasOwn(statuses,next)) problem('当前状态不支持此操作。');
      task.status = next;
    }
    task.version += 1;
    task.history.unshift({action,at:iso(),from:action === 'reschedule' ? oldDue : oldStatus,to:action === 'reschedule' ? task.due : task.status});
    log(state,'task',task.title + ' · ' + (action === 'reschedule' ? '改期至 ' + task.due : statuses[task.status]));
    return task;
  }

  function addLedger(state, args) {
    if (!Object.hasOwn(categories,args.category)) problem('请选择台账类别。');
    const title = clean(args.title, 100);
    const detail = clean(args.detail, 1600);
    const date = clean(args.date, 10);
    const status = clean(args.status, 40);
    const options = {interview:['待联系','已沟通','有试点意向'],measure:['待测量','已记录','异常保留'],evidence:['待补证据','已附来源','待复核']};
    if (!title || !detail || !validDay(date) || !options[args.category].includes(status)) problem('请填完整台账标题、日期、状态及依据。');
    const entry = {id:'LOG-' + id(),category:args.category,title,detail,date,status,createdAt:iso()};
    state.ledger.unshift(entry);
    return entry;
  }

  const required = {
    pets:['name','species','breed','createdAt'],
    records:['petId','type','serviceDate','observation','raw','reviewer','source','savedAt'],
    tasks:['recordId','petId','title','basis','due','owner','status'],
    drafts:['raw','source','createdAt'],
    ledger:['category','title','detail','date','status','createdAt'],
    events:['at','action','description']
  };
  const dateFields = new Set(['serviceDate','due','date']);
  function validateBackup(input) {
    if (input?.format !== 'petdesk-backup' || input?.schema !== 1 || input.state?.version !== 1) problem('请选择由本工作台导出的 JSON 备份。');
    const source = store.ensure(input.state);
    for (const key of kinds) {
      if (!Array.isArray(source[key]) || source[key].length > 5000) problem('备份数据结构有误。');
      const seen = new Set();
      for (const row of source[key]) {
        if (!row || typeof row.id !== 'string' || !/^[\w-]{1,100}$/.test(row.id) || seen.has(row.id)) problem('备份含无效或重复编号。');
        seen.add(row.id);
        if (required[key].some(field => typeof row[field] !== 'string' || row[field].length > 4000 || (dateFields.has(field) && !validDay(row[field])))) problem('备份字段或日期无效。');
        if ((key === 'records' || key === 'drafts') && (!Object.hasOwn(sourceName,row.source) || typeof row.risk !== 'boolean')) problem('备份中的草稿来源无效。');
        if (row.receipt != null && (typeof row.receipt !== 'object' || typeof row.receipt.id !== 'string' || typeof row.receipt.model !== 'string' || !Number.isFinite(row.receipt.elapsed))) problem('备份中的模型回执无效。');
        if (key === 'drafts' && (!row.fields || Object.keys(fieldNames).some(field => typeof row.fields[field] !== 'string' || row.fields[field].length > 4000))) problem('备份中的草稿字段无效。');
        if (key === 'tasks' && (!Object.hasOwn(statuses,row.status) || !Number.isInteger(row.version) || row.version < 1 || typeof row.handoff !== 'boolean' || !Array.isArray(row.history) || row.history.some(item => !item || typeof item.at !== 'string' || typeof item.action !== 'string' || typeof item.to !== 'string'))) problem('备份中的待办历史无效。');
        if (key === 'ledger' && !Object.hasOwn(categories,row.category)) problem('备份中的台账类别无效。');
      }
    }
    const petIds = new Set(source.pets.map(item => item.id));
    const records = new Map(source.records.map(item => [item.id,item]));
    if (source.records.some(item => !petIds.has(item.petId)) || source.tasks.some(item => !petIds.has(item.petId) || records.get(item.recordId)?.petId !== item.petId) || source.drafts.some(item => item.savedId && !records.has(item.savedId))) problem('备份中的档案、服务或待办关联不完整。');
    store.validate(source);
    if (source.drafts.some(draft=>draft.visitId&&!source.visits.some(visit=>visit.id===draft.visitId))) problem('备份中的草稿缺少关联工单。');
    return source;
  }

  function backup(state) {
    return {format:'petdesk-backup',schema:1,exportedAt:iso(),state};
  }

  function importBackup(state, input) {
    const incoming = validateBackup(input);
    let count = 0;
    let conflicts = 0;
    for (const key of [...kinds,...store.keys]) {
      const byId = new Map(state[key].map(item => [item.id,item]));
      const additions = [];
      for (const item of incoming[key]) {
        if (!byId.has(item.id)) additions.push(item);
        else if (JSON.stringify(byId.get(item.id)) !== JSON.stringify(item)) {
          const {customerId: currentOwner,...current} = byId.get(item.id);
          if (key!=='pets' || !currentOwner || item.customerId || JSON.stringify(current)!==JSON.stringify(item)) conflicts += 1;
        }
      }
      if (conflicts) problem('备份与当前数据存在同编号冲突，导入已取消，原数据保持完整。',409);
      state[key] = [...additions,...state[key]];
      count += additions.length;
    }
    store.validate(state);
    return {count};
  }

  function apply(state, action, args, user={role:'owner',username:'offline'}) {
    store.ensure(state);
    store.authorize(action,args,user);
    if (action === 'draft.store') return addDraft(state, args);
    if (action === 'record.save') return saveRecord(state, args);
    if (action === 'task.update') return updateTask(state, args);
    if (action === 'ledger.add') return addLedger(state, args);
    if (action === 'backup.import') return importBackup(state, args);
    return store.apply(state,action,args,user);
  }

  const core = {statuses,categories,services,sourceName,fieldNames,day,seed,sample,prepareDraft,apply,backup,validateBackup,problem,medical};
  if (typeof module === 'object' && module.exports) module.exports = core;
  else globalThis.PetDeskCore = core;
})();

