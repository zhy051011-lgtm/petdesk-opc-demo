(function () {
  'use strict';

  const core = globalThis.PetDeskCore;
  const store = globalThis.PetDeskStore;
  const storeUi = globalThis.PetDeskStoreUi;
  const careUi = globalThis.PetDeskCareUi;
  const couponUi = globalThis.PetDeskCouponUi;
  const pitch = globalThis.PetDeskPitch;
  const publicReview = document.documentElement.dataset.publicReview === '1';
  const $ = selector => document.querySelector(selector);
  const names = {...storeUi.labels,work:'服务复核',pets:'宠物档案',tasks:'跟进待办',ledger:'试点与证据',pitch:'路演提词',settings:'备份与设置'};
  const glyphs = {
    paw:'<path d="M6 17.2c0-2.4 2.7-3.2 3.7-5a2.8 2.8 0 0 1 4.6 0c1 1.8 3.7 2.6 3.7 5 0 2-1.7 3-3.6 2.3l-1.5-.5a3 3 0 0 0-1.8 0l-1.5.5C7.7 20.2 6 19.2 6 17.2Z"/><ellipse cx="4.8" cy="10.3" rx="1.7" ry="2.2" transform="rotate(-25 4.8 10.3)"/><ellipse cx="9.4" cy="6.1" rx="1.7" ry="2.2"/><ellipse cx="14.6" cy="6.1" rx="1.7" ry="2.2"/><ellipse cx="19.2" cy="10.3" rx="1.7" ry="2.2" transform="rotate(25 19.2 10.3)"/>',
    grid:'<rect x="3" y="3" width="7" height="7" rx="1.3"/><rect x="14" y="3" width="7" height="7" rx="1.3"/><rect x="3" y="14" width="7" height="7" rx="1.3"/><rect x="14" y="14" width="7" height="7" rx="1.3"/>',
    users:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M17 5a3 3 0 0 1 0 6m5 9v-2a5 5 0 0 0-4-5"/>',
    receipt:'<path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8m-8 4h8m-8 4h3"/>',
    box:'<path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5zM3.5 7.5l8.5 4.7 8.5-4.7M12 12.2V21m-4.5-15.6 8.8 4.7"/>',
    file:'<path d="M4 6.5A2 2 0 0 1 6 4.5h4l2 2h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M8 12h8m-8 4h5"/>',
    check:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 2.5 2.5L16 9"/>',
    chart:'<path d="M4 4v15h16M8 15v-4m4 4V8m4 7V5"/>',
    screen:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4m-2.5-13 5 3-5 3Z"/>',
    settings:'<circle cx="12" cy="12" r="3"/><path d="m10 3-.6 2.2L7 6.5l-2.2-.6-2 3.5 1.6 1.6v2l-1.6 1.6 2 3.5 2.2-.6 2.4 1.3L10 21h4l.6-2.2 2.4-1.3 2.2.6 2-3.5-1.6-1.6v-2l1.6-1.6-2-3.5-2.2.6-2.4-1.3L14 3z"/>',
    chevron:'<path d="m9 6 6 6-6 6"/>',
    left:'<path d="m15 6-6 6 6 6"/>',
    arrow:'<path d="M4 12h15m-5-5 5 5-5 5"/>',
    spark:'<path d="M12 3c.8 5.3 3.7 8.2 9 9-5.3.8-8.2 3.7-9 9-.8-5.3-3.7-8.2-9-9 5.3-.8 8.2-3.7 9-9Zm7 0v4m-2-2h4"/>',
    note:'<path d="M15 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zm0 0v5h5M8 12h8m-8 4h8"/>',
    clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    shield:'<path d="M12 3 4.5 6.2v5c0 4.6 3.4 7.4 7.5 9.8 4.1-2.4 7.5-5.2 7.5-9.8v-5Z"/><path d="m9 12 2 2 4-4"/>',
    external:'<path d="M14 4h6v6m0-6-9 9m7 0v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5"/>',
    download:'<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>'
  };
  const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (glyphs[name] || '') + '</svg>';
  const escape = value => String(value ?? '').replace(/[&<>"']/g,char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const routeOf = () => Object.hasOwn(names,location.hash.slice(1)) && !(publicReview && location.hash === '#pitch') ? location.hash.slice(1) : 'home';
  const briefTime = value => {
    const time = new Date(value);
    return Number.isNaN(time.getTime()) ? '时间未记录' : new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(time);
  };
  const petName = key => state.pets.find(pet => pet.id === key)?.name || '宠物档案';
  const button = (label, action, {look='outline', glyph='', extra=''} = {}) => '<button type="button" class="button ' + look + '" data-action="' + action + '" ' + extra + '>' + (glyph ? icon(glyph) : '') + label + '</button>';
  const link = (label, route, look='outline', glyph='') => '<a class="button '+look+'" href="#'+route+'">'+(glyph?icon(glyph):'')+label+'</a>';
  const badge = (label, look='') => '<span class="badge '+look+'">'+escape(label)+'</span>';
  const empty = label => '<div class="list-empty">'+escape(label)+'</div>';
  const rows = [
    {key:'interview',label:'门店访谈',title:'门店访谈',statuses:['待联系','已沟通','有试点意向'],hint:'记录门店现有流程、最近一次交接遗漏和是否愿意试点。'},
    {key:'measure',label:'试点测量',title:'试点测量',statuses:['待测量','已记录','异常保留'],hint:'记录同批样本范围、两种流程用时、错误和异常原因。'},
    {key:'evidence',label:'证据台账',title:'证据台账',statuses:['待补证据','已附来源','待复核'],hint:'记录可核验的原文出处、日期、回执编号或账单路径。'}
  ];
  const taskActions = {created:'创建',done:'完成',cancel:'取消',reopen:'重开',reschedule:'改期'};
  const offline = document.documentElement.dataset.offline === '1' || location.protocol === 'file:';
  const localService=location.hostname==='127.0.0.1'||location.hostname==='localhost';
  const reconnectHelp=localService
    ? '未连接到本机服务。请在应用文件夹双击 START.cmd，再从新打开的页面继续。'
    : '工作台暂时连不上。请确认演示主机和临时连接仍在运行，再刷新页面。';
  const cacheKey = 'petdesk-public-jury-demo-v1';
  let state, offlineState, user, settings = {enabled:false}, draft, saved, raw = '', draftMode = 'rules', visitContext = '';
  const offlineProposals=new Map();
  let route = routeOf(), petFilter = '', selectedPet = '', taskFilter = 'open', ledgerTab = 'interview';
  let slide = 0, notes = false, stage = false, demo = null, timerStart = 0, timerInterval, toastTimeout, sessionOnly = false, busy = false;

  document.querySelectorAll('[data-icon]').forEach(el => {el.innerHTML=icon(el.dataset.icon);});

  async function request(path, value) {
    let response;
    try {
      response=await fetch(path,value === undefined ? {} : {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)});
    } catch (error) {
      throw new Error(reconnectHelp,{cause:error});
    }
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw Object.assign(new Error(data.error || reconnectHelp),{status:response.status});
    }
    try {return await response.json();}
    catch (error) {
      throw new Error(reconnectHelp,{cause:error});
    }
  }

  function readOffline() {
    try {
      const data = localStorage.getItem(cacheKey);
      if (data) return core.validateBackup(JSON.parse(data));
    } catch { sessionOnly = true; }
    return core.seed();
  }

  function storeOffline(newState) {
    try { localStorage.setItem(cacheKey,JSON.stringify(core.backup(newState))); }
    catch { sessionOnly = true; }
  }

  async function operation(action,args) {
    if (!offline) {
      const result = action==='backup.import'?await request('/api/backup',args):await request('/api/action',{action,args});
      state = result.state;
      return result.result;
    }
    if (action==='agent.ask') {
      const {proposal,...answer}=store.plan(offlineState,args.query,user);
      if (proposal) {
        core.apply(structuredClone(offlineState),proposal.action,proposal.args,user);
        answer.confirmation=store.randomId();
        offlineProposals.set(answer.confirmation,proposal);
      }
      return answer;
    }
    let confirmation;
    if (action==='agent.confirm') {
      confirmation=args.id;
      const proposal=offlineProposals.get(confirmation);
      if (!proposal) core.problem('请重新发起确认。',409);
      ({action,args}=proposal);
    }
    store.authorize(action,args,user);
    const next = action === 'demo.reset' ? core.seed(args.empty===true) : structuredClone(offlineState);
    let result = {};
    if (action === 'draft.create') result = core.apply(next,'draft.store',{...core.prepareDraft(args.raw,args.mode),...(args.visitId?{visitId:args.visitId}:{})},user);
    else if (action !== 'demo.reset') result = core.apply(next,action,args,user);
    if (confirmation) offlineProposals.delete(confirmation);
    storeOffline(next);
    offlineState = next;
    state = store.forRole(next,user);
    return result;
  }

  function notify(message,error=false) {
    clearTimeout(toastTimeout);
    const el = $('#toast');
    el.textContent = message;
    el.hidden = false;
    el.classList.toggle('error',error);
    toastTimeout = setTimeout(() => {el.hidden=true;},3800);
  }

  function connection() {
    const connectionEl=$('#connection');
    connectionEl.querySelector('span').textContent = offline ? (sessionOnly?'演示 · 本次窗口':publicReview?'网页演示 · 浏览器存储':'离线 · 浏览器存储') : (settings.hosted?'私有云演示':'本地服务已连接');
  }

  function field(label,name,value='',options={}) {
    const base = 'name="'+name+'" ' + (options.required?'required ':'') + (options.off?'disabled ':'');
    let input;
    if (options.choices) {
      const choices = options.choices.includes(value) ? options.choices : ['',...options.choices.filter(item => item !== '')];
      input = '<select '+base+'>'+choices.map(valueOption=>'<option value="'+escape(valueOption)+'" '+(valueOption===value?'selected':'')+'>'+escape(valueOption || '请选择')+'</option>').join('')+'</select>';
    } else if (options.multiline) {
      input = '<textarea '+base+' maxlength="'+(options.max||600)+'" rows="2">'+escape(value)+'</textarea>';
    } else {
      input = '<input '+base+' type="'+(options.type||'text')+'" '+(options.type==='date'?'':'maxlength="'+(options.max||100)+'" ')+'value="'+escape(value)+'">';
    }
    return '<label class="field'+(options.full?' full':'')+'">'+escape(label)+input+'</label>';
  }

  const head = (glyph,title,sub='',extra='') => '<div class="card-head"><span class="section-icon">'+icon(glyph)+'</span><div><h2>'+title+'</h2>'+(sub?'<p>'+sub+'</p>':'')+'</div>'+extra+'</div>';
  const section = (title,sub,actions='') => '<header class="section-head"><div><h1>'+title+'</h1><p>'+sub+'</p></div>'+(actions?'<div class="actions">'+actions+'</div>':'')+'</header>';

  function review() {
    if (saved) {
      return '<section class="card" id="review-panel">'+head('shield','确认服务记录','档案和待办已按本次审核结果更新',badge('已保存'))+
        '<div class="success-review"><h3>'+escape(petName(saved.petId))+' · '+escape(saved.type)+'</h3><p>服务日期 '+escape(saved.serviceDate)+' · 审核人 '+escape(saved.reviewer)+'</p><div class="actions">'+
        button('查看宠物档案','open-pet',{look:'primary',glyph:'file',extra:'data-id="'+escape(saved.petId)+'"'})+link('查看跟进待办','tasks')+(saved.visitId?link('前往工单结算','orders','outline','receipt'):'')+'</div></div></section>';
    }
    if (!draft) {
      return '<section class="card" id="review-panel">'+head('shield','确认服务记录','审核后写入档案，可同时创建待办',badge('等待录入','gray'))+
        '<div class="empty-review"><span class="glyph">'+icon('note')+'</span><strong>暂无待审核草稿</strong><p>输入原文后，生成一份可修改的草稿。</p></div>'+
        '<div class="review-steps"><span>'+icon('note')+'录入原文</span><span>'+icon('shield')+'人工复核</span><span>'+icon('check')+'更新档案与待办</span></div></section>';
    }
    const f = draft.fields;
    const visit=state.visits.find(item=>item.id===draft.visitId);
    const staff=state.staff.find(item=>item.id===visit?.staffId);
    const hasTask = draft.risk || Boolean(f.followup);
    const petSelect = visit?'<div class="full">工单宠物 · <strong>'+escape(petName(visit.petId))+'</strong></div>':'<label class="field full">关联档案<select name="petId"><option value="">新建独立宠物档案</option>'+state.pets.map(pet=>'<option value="'+escape(pet.id)+'">'+escape(pet.name+' · '+pet.breed+' · '+pet.id.slice(-8))+'</option>').join('')+'</select></label>';
    return '<section class="card" id="review-panel">'+head('shield','确认服务记录','草稿来源 · '+escape(core.sourceName[draft.source]),badge(draft.risk?'转人工':'待复核','amber'))+
      (draft.risk?'<div class="risk"><strong>需人工处理</strong><br>原文触及疾病、用药或紧急情况。确认后只创建内部人工处理待办。</div>':'')+
      '<details><summary>查看保留的服务原文</summary><pre class="raw-text">'+escape(draft.raw)+'</pre></details>'+
      '<form id="review-form" novalidate><div class="form-grid review-fields">'+petSelect+
      (visit?'':'<div class="form-grid full" id="new-pet-fields">'+field('宠物名称','petName',f.petName,{max:40})+field('宠物类型','species',f.species,{choices:['','犬','猫','其他']})+field('品种','breed',f.breed,{max:50,full:true})+'</div>')+
      field('服务项目','type',visit?.serviceType||f.type,{choices:['',...core.services],off:Boolean(visit)})+field('服务日期','serviceDate',visit?.start.slice(0,10)||f.serviceDate,{type:'date',off:Boolean(visit)})+
      field('服务观察','observation',f.observation,{multiline:true,full:true})+field('审核人','reviewer',f.owner||staff?.name||'',{max:40,full:true})+'</div>'+
      '<label class="tick"><input type="checkbox" name="makeTask" '+(hasTask?'checked ':'')+(draft.risk?'disabled':'')+'>同时创建内部跟进待办</label>'+
      '<fieldset class="fieldset" id="task-fields" '+(hasTask?'':'hidden')+'><legend>待办信息</legend><div class="form-grid">'+
      field('跟进事项','followup',f.followup,{full:true,off:draft.risk})+field('跟进依据','basis',f.basis,{multiline:true,full:true,max:350,off:draft.risk})+field('跟进日期','due',f.due,{type:'date',off:draft.risk})+field('负责人','owner',f.owner,{max:40})+'</div></fieldset>'+
      receiptView(draft.receipt)+
      '<label class="tick"><input type="checkbox" name="confirmed" required>我已复核原文、服务信息与待办。</label><p class="inline-error" hidden></p>'+
      '<button class="button primary" type="submit">'+icon('check')+'确认保存</button></form></section>';
  }

  function receiptView(receipt) {
    if (!receipt) return '';
    return '<details><summary>模型调用回执</summary><p class="block-copy">'+escape(receipt.model)+' · '+escape(receipt.elapsed)+' ms · '+escape(receipt.usage?.total_tokens ?? '未返回')+' Token<br>'+escape(receipt.id)+'</p></details>';
  }

  function workView() {
    const visit=state.visits.find(item=>item.id===visitContext);
    const open = state.tasks.filter(task=>task.status==='open').length;
    const kpi = (routeKey,glyph,value,label) => '<a class="kpi" href="#'+routeKey+'"><span class="glyph">'+icon(glyph)+'</span><span><strong>'+value+'</strong><small>'+label+'</small></span><span>'+icon('chevron')+'</span></a>';
    const recent = state.records.slice(0,4).map(record=>'<div class="recent-row"><strong>'+escape(petName(record.petId))+'</strong><span>'+escape(record.type)+'</span><span>'+escape(record.serviceDate)+'</span>'+button('详情','open-pet',{extra:'data-id="'+escape(record.petId)+'"'})+'</div>').join('');
    return (visit?section('服务工单复核',escape(petName(visit.petId)+' · '+visit.serviceName+' · '+visit.start.replace('T',' ')),link('返回预约与工单','schedule')):'<section class="hero"><div class="hero-copy"><p class="eyebrow">'+icon('spark')+'服务留档与交接</p><h1>把一次洗护，<br><em>变成下一步行动。</em></h1><p>整理服务原话，员工复核后更新宠物档案，并安排后续跟进。</p><div class="actions">'+button('载入洗护样例','sample',{look:'lime',glyph:'arrow',extra:'data-kind="normal"'})+link('打开路演提词','pitch','outline','screen')+'</div></div>'+
      '<div class="hero-art"><img src="./grooming.webp" alt="金毛犬在宠物洗护台接受梳理"><span class="hero-caption">洗护场景示意</span></div></section>')+
      '<div class="kpis">'+kpi('pets','paw',state.pets.length,'宠物档案')+kpi('pets','note',state.records.length,'已审服务记录')+kpi('tasks','clock',open,'待跟进事项')+'</div>'+
      '<div class="workflow-grid"><section class="card" id="composer">'+head('note','录入服务原文','支持自然语言与字段式记录',visit?badge('已关联工单'):'')+
      '<form id="draft-form"><label class="field" for="service-raw">员工记录</label><textarea id="service-raw" name="raw" maxlength="1600" placeholder="例如：给布丁做了基础洗护，左前爪毛结已梳开。主人希望过几天回访梳毛情况。">'+escape(raw)+'</textarea>'+
      (visit?'':'<div class="samples"><span>快速样例</span><button type="button" class="sample" data-action="sample" data-kind="normal">洗护回访</button><button type="button" class="sample" data-action="sample" data-kind="risk">用药咨询转人工</button></div>')+
      '<div class="actions composer-actions"><label class="visually-hidden" for="draft-mode">草稿模式</label><select id="draft-mode" name="mode"><option value="rules" '+(draftMode==='rules'?'selected':'')+'>本地规则</option><option value="manual" '+(draftMode==='manual'?'selected':'')+'>手动填写</option><option value="ai" '+(settings.enabled?'':'disabled')+' '+(draftMode==='ai'?'selected':'')+'>DeepSeek '+(settings.enabled?'模型':'未配置')+'</option></select>'+
      '<button class="button primary" type="submit">'+icon('spark')+'生成待审核草稿</button></div>'+
      '<p class="hint" id="mode-hint"></p><p class="inline-error" hidden></p></form></section>'+review()+'</div>'+
      '<section class="card recent">'+head('clock','最近服务','已复核的服务记录')+(recent||empty('暂无服务记录。'))+'</section>';
  }

  function petView() {
    const selected=state.pets.find(pet => pet.id===selectedPet);
    return section('宠物档案','按宠物独立编号查看服务历史与原文。',link('录入服务','work','primary','plus'))+
      '<div class="filters"><label class="visually-hidden" for="pet-search">搜索宠物</label><input id="pet-search" type="search" placeholder="搜索宠物、品种或档案编号" value="'+escape(petFilter)+'"></div><div id="pet-results">'+petResults()+'</div>'+
      (selected?'<div class="store-stack">'+petHistory(selected)+careViews.petArchive(selected)+'</div>':'');
  }

  function petResults() {
    const query=petFilter.trim().toLowerCase();
    const matching=state.pets.filter(pet=>[pet.name,pet.species,pet.breed,pet.id].join(' ').toLowerCase().includes(query));
    return matching.length?'<div class="item-grid">'+matching.map(pet=>'<button type="button" class="card pet-card '+(pet.id===selectedPet?'selected':'')+'" data-action="open-pet" data-id="'+escape(pet.id)+'"><span class="pet-mark">'+icon('paw')+'</span><span class="pet-meta"><strong>'+escape(pet.name)+'</strong><small>'+escape(pet.species+(pet.breed?' · '+pet.breed:''))+' · '+escape(pet.id.slice(-8))+'</small></span>'+badge(state.records.filter(item=>item.petId===pet.id).length+' 条服务')+icon('chevron')+'</button>').join('')+'</div>':empty('没有匹配的宠物档案。');
  }

  function petHistory(pet) {
    const records=state.records.filter(record=>record.petId===pet.id);
    const customer=state.customers.find(item=>item.id===pet.customerId);
    return '<section id="pet-history" class="card recent" tabindex="-1">'+head('file',escape(pet.name)+'的服务历史',escape(pet.id+(customer?' · 客户 '+customer.name:'')))+
      (records.length?records.map(record=>'<article class="list-item"><h3>'+escape(record.type)+' '+(record.risk?badge('转人工','amber'):'')+'</h3><p>'+escape(record.serviceDate)+' · 审核人 '+escape(record.reviewer)+' · '+escape(core.sourceName[record.source])+'</p><p>'+escape(record.observation || '未填写观察。')+'</p><details><summary>查看服务原文</summary><pre class="raw-text">'+escape(record.raw)+'</pre></details>'+receiptView(record.receipt)+'</article>').join(''):empty('档案已建立，等待首条服务记录。'))+'</section>';
  }

  function tasksView() {
    const list=state.tasks.filter(task=>taskFilter==='all'||task.status===taskFilter);
    const menu=[['open','待跟进'],['done','已完成'],['cancelled','已取消'],['all','全部']];
    return section('跟进待办','每条待办都可回查服务依据、负责人及改期历史。',link('录入服务','work','primary','plus'))+
      '<div class="toolbar">'+menu.map(([key,label])=>button(label,'task-filter',{extra:'data-kind="'+key+'" aria-pressed="'+(taskFilter===key)+'"',look:'outline'+(taskFilter===key?' active':'')})).join('')+'</div>'+
      (list.length?'<div class="item-grid">'+list.map(taskCard).join('')+'</div>':empty('此状态下暂无跟进事项。'));
  }

  function taskCard(task) {
    const base='data-id="'+escape(task.id)+'"';
    const statusLabel=task.status==='open' && task.due<core.day() ? '已逾期' : core.statuses[task.status];
    const options=task.status==='open'?
      button('完成','task-change',{look:'primary',glyph:'check',extra:base+' data-kind="done"'})+
      button('改期','task-date',{extra:base})+
      button('取消','task-change',{extra:base+' data-kind="cancel"'}) :
      button('重开待办','task-change',{extra:base+' data-kind="reopen"'});
    const history=task.history.map(item=>'<li>'+escape(briefTime(item.at))+' · '+escape(taskActions[item.action]||item.action)+' · '+(item.from?escape(core.statuses[item.from]||item.from)+' → ':'')+escape(core.statuses[item.to]||item.to)+'</li>').join('');
    return '<article class="card task-card"><div class="actions">'+badge(statusLabel,task.status==='open'?'amber':'gray')+(task.handoff?badge('人工处理','red'):'')+'</div><h2>'+escape(task.title)+'</h2><p class="task-meta">'+escape(petName(task.petId))+' · '+escape(task.owner)+' · '+escape(task.due)+'</p><p class="block-copy">依据 '+escape(task.basis)+'</p><div class="actions">'+options+button('服务记录','open-pet',{extra:'data-id="'+escape(task.petId)+'"'})+'</div><details><summary>处理历史 · '+task.history.length+' 条</summary><ol class="history">'+history+'</ol></details></article>';
  }
  function ledgerView() {
    const tab=rows.find(item=>item.key===ledgerTab);
    const entries=state.ledger.filter(item=>item.category===ledgerTab);
    const actualReceipts=state.drafts.filter(item=>item.receipt);
    const baseline=[
      {title:'本地服务闭环',detail:'现场可观察原文、复核结果、独立档案编号和待办历史。',status:'可演示'},
      {title:'真实模型调用与费用',detail:actualReceipts.length?'本工作台已保存 '+actualReceipts.length+' 条模型回执。实际费用需与服务商账单核对。':'当前工作台暂无模型回执，实际费用待服务商账单确认。',status:actualReceipts.length?'有回执':'待补证据'},
      {title:'试点、付费及业务效果',detail:'原工作台材料未提供可核验门店、收款或节时数据。',status:'待验证'}
    ];
    const listEntry=item=>'<article class="list-item"><h3>'+escape(item.title)+' '+badge(item.status,item.status==='可演示'?'':'amber')+'</h3><p>'+escape(item.detail)+'</p>'+(item.date?'<p>'+escape(item.date)+'</p>':'')+'</article>';
    return section('试点与证据','记录访谈、试点对照和可追溯的验收证据。',button('新增台账条目','ledger-add',{look:'primary',glyph:'plus'}))+
      '<div class="info-grid"><section class="card">'+head('chart','试点计划','龙湾及周边有洗护或寄养业务的独立门店')+'<div class="meter-pair"><div><strong>10 家</strong><span>访谈目标</span></div><div><strong>1 家</strong><span>自愿试点目标</span></div></div><p class="hint">访谈目标与试点名额来自原项目方案。</p></section>'+
      '<section class="card">'+head('clock','对照测量','用同一批经授权的服务记录')+'<p class="block-copy">对比录入、审核、纠错与查找的总用时，保留字段错误、遗漏和失败样本。单店贡献按实收扣除模型、运行、交付与支持成本。</p></section></div>'+
      '<section class="card recent">'+head('note','试点台账')+'<div class="toolbar">'+rows.map(item=>button(item.label,'ledger-filter',{extra:'data-kind="'+item.key+'" aria-pressed="'+(ledgerTab===item.key)+'"',look:'outline'+(ledgerTab===item.key?' active':'')})).join('')+'</div><p class="block-copy">'+tab.hint+'</p>'+
      (entries.length?entries.map(listEntry).join(''):empty('暂无'+tab.label+'条目。'))+'</section>'+
      '<section class="card recent">'+head('shield','当前证据状态')+baseline.map(listEntry).join('')+
      (actualReceipts.length?'<h3>已保存的模型回执</h3>'+actualReceipts.map(item=>receiptView(item.receipt)).join(''):'')+'</section>';
  }

  function pitchView() {
    const part=pitch.slides[slide];
    const visual=['paw','note','grid','shield','chart','check'][slide];
    const title=slide===0?escape(part.title).replace('，','，<br>'):escape(part.title);
    return '<div class="pitch-head">'+section('路演提词','按原工作台的 6 分钟路演与 4 分钟问答口径编排。')+'</div>'+
      '<section class="pitch-card '+(slide===0?'cover':'')+'" aria-label="演示页 '+(slide+1)+'"><div><p class="eyebrow">'+icon('screen')+'OPC 路演 · '+part.time+'</p><h1>'+title+'</h1><p class="subtitle">'+escape(part.subtitle)+'</p><ul>'+part.points.map(point=>'<li>'+escape(point)+'</li>').join('')+'</ul>'+(part.action?'<div class="actions">'+button(part.action,'demo-start',{look:'lime',glyph:'arrow'})+badge(offline?'当前：离线 HTML':settings.hosted?'当前：私有云演示':'当前：本地服务')+'</div>':'')+'</div>'+
      (slide===0?'':'<div class="pitch-symbol" aria-hidden="true">'+icon(visual)+'</div>')+'</section>'+
      '<div class="pitch-tools"><div class="actions">'+button('上一页','pitch-prev',{glyph:'left',extra:slide===0?'disabled':''})+'<strong>'+(slide+1)+' / '+pitch.slides.length+'</strong>'+button('下一页','pitch-next',{glyph:'chevron',extra:slide===pitch.slides.length-1?'disabled':''})+'</div><div class="actions"><span class="timer" id="pitch-timer">'+timerLabel()+'</span>'+button(timerStart?'重置计时':'开始计时','timer',{glyph:'clock'})+
      (stage?'':button(notes?'收起讲稿':'查看讲稿','pitch-notes',{glyph:'note',extra:'aria-pressed="'+notes+'"'}))+button(stage?'退出放映':'大屏放映','stage',{glyph:'screen',look:'primary'})+'</div></div>'+
      (notes?'<section class="card pitch-notes">'+head('note','本页讲稿')+'<p>'+escape(part.notes)+'</p>'+(slide===3&&offline?'<p>使用离线 HTML 时，补充说明：这一台用浏览器存储演示，SQLite 是本地服务版的保存方式。</p>':'')+'</section>':'')+
      '<section class="card qa">'+head('note','答辩速查','4 分钟问答准备')+pitch.answers.map(([question,answer])=>'<details><summary>'+escape(question)+'</summary><p>'+escape(answer)+'</p></details>').join('')+'</section>';
  }

  function timerLabel() {
    const seconds=timerStart?Math.max(0,Math.floor((Date.now()-timerStart)/1000)):0;
    return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
  }

  function settingsView() {
    const description=offline?'当前数据保存在此浏览器。备份可手工导入服务版。':settings.hosted?'当前为私有云端演示工作区。':'当前数据写入本机 SQLite 数据库。';
    return section('备份与设置','管理当前账号和工作区数据。')+
      '<div class="stacked">'+(user.role==='owner'?'<section class="card">'+head('download','工作台备份')+
      '<div class="settings-row"><div><h3>导出或导入 JSON</h3><p class="hint">'+description+' 服务版业务备份含照片附件。同编号冲突时会取消导入。</p></div><div class="actions">'+button('导出备份','backup',{look:'primary',glyph:'download'})+button('导入备份','import')+'<input id="restore-file" type="file" accept=".json,application/json" hidden></div></div>'+
      '<div class="settings-row"><div><h3>重新开始演示</h3><p class="hint">重置会删除本工作区业务数据。需要保留时请先导出。</p></div>'+button('重置演示','reset',{look:'danger'})+'</div></section>':'')+
      (!offline?'<section class="card">'+head('shield','当前账号',escape(user.name+' · '+store.roleNames[user.role]))+'<div class="actions">'+button('修改密码','change-password')+(!settings.hosted?button('恢复手机号','recovery-phone'):'')+(user.role==='owner'?link('账号与权限','accounts'):'')+'</div></section>':'')+
      (user.role!=='clerk'?'<section class="card">'+head('note','路演和试点')+'<div class="actions">'+link('试点与证据','ledger')+(publicReview?'':link('路演提词','pitch'))+'</div></section>':'')+
      '<section class="card">'+head('spark','草稿来源',settings.enabled?'已配置 '+escape(settings.model):'当前启用本地规则与手动填写')+'<p class="block-copy">本地规则与手动填写支持断网使用。配置 DeepSeek 后可主动选择模型模式，审核前可核对模型回执。</p></section>'+
      '<section class="card">'+head('clock','近期操作','最近 12 条审核与跟进记录')+(state.events.length?state.events.slice(0,12).map(event=>'<div class="list-item"><h3>'+escape(event.description)+'</h3><p>'+escape(briefTime(event.at))+'</p></div>').join(''):empty('暂无新增的操作历史。'))+'</section></div>';
  }

  const pageContext={state:()=>state,user:()=>user,offline,core,escape,icon,button,link,badge,empty,field,head,section,operation,goToPet,showDialog,run,notify,render,request,briefTime,complete:openVisit,close:()=>$('#modal').close()};
  const careViews=careUi.create({...pageContext,setState:updated=>{state=updated;}});
  const couponViews=couponUi.create(pageContext);
  const door=storeUi.create({...pageContext,openBoarding:careViews.selectStay});
  const renderers={...door.renderers,boarding:careViews.boarding,facilities:careViews.facilities,coupons:couponViews.page,work:workView,pets:petView,tasks:tasksView,ledger:ledgerView,pitch:pitchView,settings:settingsView};

  function render() {
    if (!state) return;
    const requested=routeOf();
    const active=storeUi.allowed(requested,user)?requested:'home';
    if (active!==route) {
      route=active;
      window.scrollTo(0,0);
    }
    if (route!=='pitch') stage=false;
    document.body.classList.toggle('stage',stage);
    const inDemo=Boolean(demo && route!=='pitch');
    document.body.classList.toggle('demo-active',inDemo);
    $('#demo-return').hidden=!inDemo;
    $('#pitch-link').hidden=inDemo||publicReview;
    document.querySelectorAll('[data-route]').forEach(el=>{
      el.hidden=!storeUi.allowed(el.dataset.route,user);
      if (el.dataset.route===route) el.setAttribute('aria-current','page');
      else el.removeAttribute('aria-current');
    });
    $('#route-name').textContent=names[route];
    $('#profile-name').textContent=user.name;
    $('#profile-role').textContent=store.roleNames[user.role];
    const roleMark=$('#current-role');
    roleMark.textContent=store.roleNames[user.role];
    roleMark.dataset.role=user.role;
    $('#profile-mark').textContent=user.name.slice(0,1);
    $('#nav-count').textContent=state.tasks.filter(task=>task.status==='open').length;
    $('#view').innerHTML=renderers[route]();
    if (route==='work') updateHint();
    connection();
  }

  function updateHint() {
    const hint=$('#mode-hint');
    if (!hint) return;
    hint.textContent={
      rules:'从样例和常用字段整理草稿，缺项由员工补齐。',
      manual:'保留原文，店员自行填写结构化字段。',
      ai:'原文会发送给 DeepSeek，请先移除姓名、电话等客户信息。'
    }[draftMode];
  }

  function showDialog(title,body,form) {
    const modal=$('#modal');
    const close=button('返回','close-dialog');
    $('#modal-content').innerHTML='<h2 id="dialog-title">'+title+'</h2>'+body+'<form id="modal-form">'+form+'<p class="inline-error" hidden></p><div class="actions">'+close+'<button class="button primary" type="submit">确认</button></div></form>';
    modal.setAttribute('aria-labelledby','dialog-title');
    modal.showModal();
    return $('#modal-form');
  }

  function showError(form,error) {
    const alert=form.querySelector('.inline-error');
    if (alert && form.isConnected) {
      alert.textContent=error.message;
      alert.hidden=false;
      alert.setAttribute('role','alert');
    } else notify(error.message,true);
  }

  async function run(control,work,form) {
    if (busy) return;
    busy=true;
    if (control) control.disabled=true;
    if (form?.querySelector('.inline-error')) form.querySelector('.inline-error').hidden=true;
    try { await work(); }
    catch(error) {
      if (form) showError(form,error);
      else notify(error.message,true);
    } finally {
      busy=false;
      if (control?.isConnected) control.disabled=false;
    }
  }

  function openRecoveryPhone(control) {
    return run(control,async()=>{
      const endpoint='/api/account/recovery-phone';
      const status=await request(endpoint);
      if (status.mode==='off') throw new Error('当前服务尚未启用短信验证。');
      const mock=status.mode==='mock';
      const summary=status.maskedPhone?'当前绑定 '+escape(status.maskedPhone)+'。':'当前未绑定恢复手机号。';
      const help=mock?'模拟模式。验证码显示在主机的 SMS-INBOX.cmd。':'验证码将发送到你填写的中国大陆手机号。';
      const form=showDialog('绑定或更换恢复手机号','<p class="hint">'+summary+' '+help+'</p>',
        '<label class="field">中国大陆手机号<input name="phone" type="tel" autocomplete="tel" maxlength="16" required></label>'+
        '<label class="field">当前登录密码<input name="current" type="password" autocomplete="current-password" maxlength="120" required></label>');
      form.querySelector('[type="submit"]').textContent='发送验证码';
      form.onsubmit=event=>{
        event.preventDefault();
        run(event.submitter,async()=>{
          await request(endpoint+'/request',Object.fromEntries(new FormData(form)));
          const dialog=$('#modal');
          if (!dialog.open||!form.isConnected) return;
          dialog.close();
          const verify=showDialog('验证恢复手机号','<p class="hint">'+help+' 验证码 5 分钟内有效。</p>',
            '<label class="field">六位验证码<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>');
          verify.querySelector('[type="submit"]').textContent='验证并绑定';
          verify.onsubmit=submit=>{
            submit.preventDefault();
            run(submit.submitter,async()=>{
              const result=await request(endpoint+'/verify',Object.fromEntries(new FormData(verify)));
              dialog.close();
              notify('恢复手机号已绑定 '+result.maskedPhone+'。');
            },verify);
          };
        },form);
      };
    });
  }

  function focusOn(selector) {
    const el=$(selector);
    if (!el) return;
    el.focus({preventScroll:true});
    el.scrollIntoView({block:'nearest'});
  }

  function goToPet(key) {
    selectedPet=key;
    petFilter='';
    if (route==='pets') {
      render();
      focusOn('#pet-history');
    } else {
      location.hash='pets';
      requestAnimationFrame(()=>focusOn('#pet-history'));
    }
  }

  function openVisit(id) {
    const visit=state.visits.find(item=>item.id===id);
    if (!visit || visit.status!=='checked') return notify('请先签到，再录入服务原文。',true);
    visitContext=id;
    draft=state.drafts.find(item=>item.visitId===id&&!item.savedId)||null;
    raw=draft?.raw||'';
    saved=null;
    draftMode='rules';
    if (location.hash==='#work') render();
    else location.hash='work';
  }

  function downloadFile(data) {
    const item=document.createElement('a');
    item.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    item.download='AI-PetDesk-backup-'+core.day()+'.json';
    item.click();
    setTimeout(()=>URL.revokeObjectURL(item.href),1000);
  }

  function handleTask(buttonEl) {
    const task=state.tasks.find(item=>item.id===buttonEl.dataset.id);
    if (!task) return;
    const doChange=async(action,due,version=task.version)=>{
      await operation('task.update',{id:task.id,action,due,version});
      if ($('#modal').open) $('#modal').close();
      render();
      notify('待办已更新，处理历史已保存。');
    };
    if (buttonEl.dataset.action==='task-date') {
      const nextDate=new Date(Date.parse(task.due)+86400000).toISOString().slice(0,10);
      const shortcut=/^\d{4}-\d{2}-\d{2}$/.test(nextDate)?'<div class="date-shortcut"><button class="button subtle" type="button">延后一天</button></div>':'';
      const form=showDialog('调整跟进日期','<p>当前跟进日期 '+escape(task.due)+'</p>',field('新日期','due',task.due,{type:'date',required:true})+shortcut);
      if (shortcut) form.querySelector('.date-shortcut button').onclick=()=>{form.elements.due.value=nextDate;};
      form.onsubmit=event=>{event.preventDefault();run(event.submitter,()=>doChange('reschedule',form.elements.due.value),form);};
    } else {
      run(buttonEl,()=>doChange(buttonEl.dataset.kind));
    }
  }

  function modalLedger() {
    const tab=rows.find(item=>item.key===ledgerTab);
    const form=showDialog('新增'+tab.title,'<p>'+tab.hint+'</p>',
      '<div class="form-grid">'+field('标题','title','',{full:true,required:true})+field('日期','date',core.day(),{type:'date',required:true})+field('状态','status',tab.statuses[0],{choices:tab.statuses,required:true})+
      field('内容与依据','detail','',{multiline:true,full:true,required:true,max:1600})+'</div>');
    form.onsubmit=event=>{
      event.preventDefault();
      run(event.submitter,async()=>{
        await operation('ledger.add',{...Object.fromEntries(new FormData(form)),category:tab.key});
        $('#modal').close();
        render();
        notify('台账条目已保存。');
      },form);
    };
  }

  document.addEventListener('click',event=>{
    const target=event.target.closest('[data-action]');
    if (!target || !state || busy) return;
    const {action,kind,id}=target.dataset;
    if (action.startsWith('store-')) return door.action(target);
    if (action.startsWith('care-')) return careViews.action(target);
    if (action.startsWith('coupon-')) return couponViews.action(target);
    if (action==='session-action') return run(target,async()=>{
      if (offline) {
        sessionStorage.removeItem('petdesk-preview-role');
        history.replaceState(null,'','#home');
      }
      else await request('/api/auth/logout',{});
      location.reload();
    });
    if (action==='change-password') {
      const form=showDialog('修改登录密码','',field('当前密码','current','',{type:'password',required:true,max:120})+field('新密码（至少 8 位）','password','',{type:'password',required:true,max:120}));
      form.onsubmit=event=>{event.preventDefault();run(event.submitter,async()=>{await request('/api/auth/password',Object.fromEntries(new FormData(form)));$('#modal').close();notify('密码已更新。');},form);};
    }
    if (action==='recovery-phone') return openRecoveryPhone(target);
    if (action==='sample') {
      raw=core.sample(kind);
      if ($('#service-raw')) $('#service-raw').value=raw;
      focusOn('#service-raw');
      if (target.closest('.hero')) $('#composer').scrollIntoView({block:'start'});
    }
    if (action==='open-pet') goToPet(id);
    if (action==='task-filter') {taskFilter=kind;render();}
    if (action==='task-change' || action==='task-date') handleTask(target);
    if (action==='ledger-filter') {ledgerTab=kind;render();}
    if (action==='ledger-add') modalLedger();
    if (action==='close-dialog') $('#modal').close();
    if (action==='pitch-prev') moveSlide(-1);
    if (action==='pitch-next') moveSlide(1);
    if (action==='pitch-notes') {notes=!notes;render();}
    if (action==='stage') {stage=!stage;render();window.scrollTo(0,0);}
    if (action==='demo-start') {
      demo={slide:slide+1,stage};
      visitContext='';draft=null;raw='';saved=null;draftMode='rules';
      location.hash='work';
    }
    if (action==='demo-return' && demo) {
      ({slide,stage}=demo);
      demo=null;
      location.hash='pitch';
    }
    if (action==='timer') {
      timerStart=timerStart?0:Date.now();
      clearInterval(timerInterval);
      if (timerStart) timerInterval=setInterval(()=>{if ($('#pitch-timer')) $('#pitch-timer').textContent=timerLabel();},250);
      render();
    }
    if (action==='backup') run(target,async()=>{
      downloadFile(offline?core.backup(offlineState):await request('/api/backup'));
      notify('备份已生成。');
    });
    if (action==='import') $('#restore-file').click();
    if (action==='reset') {
      const form=showDialog('重置工作区','<p>此操作会移除当前门店业务记录。登录账号继续保留。请先导出需要保留的记录。</p><p>可恢复虚构样例，或清空后建立自己的门店档案。</p>',field('重置后数据','mode','恢复演示样例',{choices:['恢复演示样例','清空业务数据'],required:true}));
      form.onsubmit=event=>{
        event.preventDefault();
        run(event.submitter,async()=>{
          const blank=form.elements.mode.value==='清空业务数据';
          await operation('demo.reset',{confirmed:true,empty:blank});
          raw='';draft=null;saved=null;selectedPet='';draftMode='rules';taskFilter='open';ledgerTab='interview';demo=null;visitContext='';
          $('#modal').close();
          location.hash='home';
          render();
          notify(blank?'已清空业务数据。':'已恢复演示样例。');
        },form);
      };
    }
  });

  function moveSlide(delta) {
    const next=slide+delta;
    if (next<0 || next>=pitch.slides.length) return;
    slide=next;
    render();
  }

  document.addEventListener('keydown',event=>{
    if (route!=='pitch' || $('#modal').open || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
    if (event.key==='ArrowLeft' || event.key==='ArrowRight') {
      event.preventDefault();
      moveSlide(event.key==='ArrowRight'?1:-1);
    }
    if (event.key==='Escape' && stage) {stage=false;render();}
  });
  document.addEventListener('input',event=>{
    if (state) door.input(event.target);
    if (event.target.id==='service-raw') raw=event.target.value;
    if (event.target.id==='pet-search') {
      petFilter=event.target.value;
      $('#pet-results').innerHTML=petResults();
    }
  });

  document.addEventListener('change',event=>{
    const target=event.target;
    if (state) {door.change(target);careViews.change(target);couponViews.change(target);}
    if (target.id==='draft-mode') {draftMode=target.value;updateHint();}
    if (target.name==='makeTask' && $('#task-fields')) $('#task-fields').hidden=!target.checked;
    if (target.name==='petId' && $('#new-pet-fields')) $('#new-pet-fields').hidden=Boolean(target.value);
    if (target.id==='restore-file' && target.files?.length) {
      const file=target.files[0];
      run(null,async()=>{
        try {
          const limit=offline?6000000:128*1024*1024;
          if (file.size>limit) throw new Error('此备份超出页面可导入的大小，请使用主机数据库备份。');
          let backup;
          try { backup=JSON.parse(await file.text()); }
          catch { throw new Error('该文件无法解析为 JSON。'); }
          if (offline&&backup.state?.petPhotos?.some(photo=>!photo.demo)) throw new Error('含照片的备份请在服务版中恢复。');
          const result=await operation('backup.import',backup);
          render();
          notify('导入完成，新增 '+result.count+' 条记录。');
        } finally { target.value=''; }
      });
    }
  });

  document.addEventListener('submit',event=>{
    const form=event.target;
    if (form.id.startsWith('store-')) return door.submit(event);
    if (form.id==='draft-form') {
      event.preventDefault();
      const payload=Object.fromEntries(new FormData(form));
      if (visitContext) payload.visitId=visitContext;
      run(event.submitter,async()=>{
        if (payload.mode==='ai' && !confirm('这次将把服务原文发送给 DeepSeek。已确认只包含虚构或去标识化内容？')) return;
        const previousLabel=event.submitter.innerHTML;
        event.submitter.textContent='正在生成…';
        try { draft=await operation('draft.create',payload); }
        finally { event.submitter.innerHTML=previousLabel; }
        saved=null;
        render();
        const panel=$('#review-panel');
        if (panel && (innerWidth<860 || panel.getBoundingClientRect().top>180)) panel.scrollIntoView({block:'start'});
        notify(draft.risk?'已识别边界，草稿转人工。':'已生成待审核草稿。');
      },form);
    }
    if (form.id==='review-form') {
      event.preventDefault();
      run(event.submitter,async()=>{
        const fields=Object.fromEntries(new FormData(form));
        const result=await operation('record.save',{id:draft.id,fields,petId:fields.petId,reviewer:fields.reviewer,confirmed:form.elements.confirmed.checked,makeTask:form.elements.makeTask.checked});
        saved=result.record;
        draft=null;
        if (saved.visitId) {visitContext='';raw='';}
        render();
        notify('已确认保存。');
      },form);
    }
  });

  $('.skip').addEventListener('click',event=>{event.preventDefault();focusOn('#main');});
  window.addEventListener('hashchange',render);
  function loginFrame(title,summary,content) {
    $('#shell').hidden=true;
    const gate=$('#auth-gate');
    gate.hidden=false;
    document.body.classList.remove('stage','demo-active');
    gate.innerHTML='<main class="login-wrap"><section class="login-card card"><span class="brand-icon">'+icon('paw')+'</span><p class="eyebrow">青禾宠店</p><h1>'+title+'</h1><p class="block-copy">'+summary+'</p>'+content+'</section><section class="login-art"><img src="./grooming.webp" alt="宠店洗护场景"></section></main>';
    return gate;
  }
  function authView(setup,smsMode='off') {
    const demoButtons=Object.entries(storeUi.roleViews).map(([role,view])=>'<button class="role-choice" type="button" data-preview-role="'+role+'">'+
      '<span class="role-icon">'+icon(view.icon)+'</span><span><strong>体验'+store.roleNames[role]+'</strong><small>'+escape(view.access)+'</small></span>'+icon('chevron')+'</button>').join('');
    const gate=loginFrame(offline?'选择演示岗位':setup?'设置老板账号':'登录门店工作台',
      offline?'免登录试用。业务数据为虚构样例，体验记录保存在本浏览器。':setup?'首次使用请设置老板账号。账号固定为 owner，后续可在账号与权限中添加店长和店员。':'登录后，按当前岗位显示门店功能和业务数据。',
      offline?'<div class="role-choices">'+demoButtons+'</div>':'<form id="auth-form" class="stacked">'+(setup?field('老板称呼','name','',{required:true,max:50}):'<label class="field">登录账号<input name="username" autocomplete="username" maxlength="32" required></label>')+
        '<label class="field">'+(setup?'设置密码（至少 8 位）':'密码')+'<input name="password" type="password" autocomplete="'+(setup?'new-password':'current-password')+'" maxlength="120" '+(setup?'minlength="8" ':'')+'required></label><p class="inline-error" hidden></p><div class="actions spread"><button class="button primary" type="submit">'+(setup?'创建并进入':'登录')+'</button>'+(setup?'':'<button id="forgot-password" class="button subtle" type="button">忘记密码</button>')+'</div></form>');
    if ($('#forgot-password')) $('#forgot-password').onclick=()=>recoveryView(smsMode,$('#auth-form').elements.username.value);
    if (offline) gate.querySelectorAll('[data-preview-role]').forEach(control=>{control.onclick=()=>{
      const role=control.dataset.previewRole;
      sessionStorage.setItem('petdesk-preview-role',role);
      activateOffline(role);
      authenticated();
    };});
    else $('#auth-form').onsubmit=event=>{
      event.preventDefault();
      const form=event.currentTarget;
      run(event.submitter,async()=>{
        try {
          await request('/api/auth/'+(setup?'setup':'login'),Object.fromEntries(new FormData(form)));
        } catch(error) {
          if (!setup||error.status!==409) throw error;
          const session=await request('/api/session');
          if (session.setupNeeded) throw error;
          if (!session.user) {
            authView(false,session.smsMode);
            $('#auth-form').elements.username.value='owner';
            notify('老板账号已创建，请用已设置的密码登录。');
            return;
          }
        }
        ({state,settings,user}=await request('/api/state'));
        authenticated();
      },form);
    };
  }
  function recoveryView(smsMode,username) {
    const enabled=smsMode!=='off';
    const mock=smsMode==='mock';
    const smsHelp=mock?'模拟短信。主持人可在门店主机双击 SMS-INBOX.cmd 查看验证码。':'验证码将发送到此账号已验证的手机号，5 分钟内有效。';
    const localHelp='老板账号为 owner。请在门店主机双击 RECOVER-OWNER.cmd 获取应急恢复码。';
    loginFrame('找回密码',enabled?'验证账号后设置新密码。':'短信找回尚未启用。老板可用本机应急恢复，店长和店员可联系老板。',
      '<form id="recovery-form" class="stacked"><label class="field">验证方式<select name="channel">'+(enabled?'<option value="sms">'+(mock?'模拟短信验证码':'短信验证码')+'</option>':'')+'<option value="local">老板应急恢复码</option></select></label>'+
      '<label id="recovery-username" class="field">登录账号<input name="username" autocomplete="username" maxlength="32" value="'+escape(username)+'"></label>'+
      '<p id="recovery-help" class="hint"></p>'+
      '<button id="recovery-send" class="button outline" type="button">发送验证码</button><p id="recovery-status" class="hint" role="status" hidden></p>'+
      '<label class="field">验证码<input name="code" maxlength="12" autocomplete="one-time-code" required></label>'+
      '<label class="field">新密码<input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="120" required></label>'+
      '<label class="field">确认新密码<input name="confirmPassword" type="password" autocomplete="new-password" minlength="8" maxlength="120" required></label>'+
      '<p class="inline-error" hidden></p><div class="actions spread"><button class="button primary" type="submit">验证并更新密码</button><button id="recovery-back" class="button subtle" type="button">返回登录</button></div></form>');
    const form=$('#recovery-form'), send=$('#recovery-send'), help=$('#recovery-help'), status=$('#recovery-status');
    const account=form.elements.username;
    function showChannel() {
      const mobile=form.elements.channel.value==='sms';
      form.elements.code.value='';
      form.elements.code.maxLength=mobile?6:12;
      form.elements.code.inputMode=mobile?'numeric':'text';
      help.textContent=mobile?smsHelp:localHelp;
      $('#recovery-username').hidden=!mobile;
      account.disabled=!mobile;
      account.required=mobile;
      send.hidden=!mobile;
      status.hidden=true;
    }
    form.elements.channel.onchange=showChannel;
    showChannel();
    send.onclick=()=>run(send,async()=>{
      if (!account.reportValidity()) return;
      await request('/api/auth/recover/sms',{username:account.value});
      status.textContent=mock?'如果账号已绑定手机号，请在主机查看模拟短信。':'如果账号已绑定手机号，请查收短信。';
      status.hidden=false;
      form.elements.code.focus();
    },form);
    $('#recovery-back').onclick=()=>{
      authView(false,smsMode);
      $('#auth-form').elements.username.value=account.value;
    };
    form.onsubmit=event=>{
      event.preventDefault();
      run(event.submitter,async()=>{
        const data=Object.fromEntries(new FormData(form));
        if (data.password!==data.confirmPassword) throw new Error('两次输入的新密码不一致。');
        await request('/api/auth/recover/reset',data);
        authView(false,smsMode);
        $('#auth-form').elements.username.value=data.channel==='sms'?data.username:'owner';
        notify('密码已更新，请用新密码登录。');
      },form);
    };
    (enabled&&!account.value?account:form.elements.code).focus();
  }
  function activateOffline(role) {
    user={role,username:'offline-'+role,name:'演示'+store.roleNames[role]};
    offlineState=readOffline();
    state=store.forRole(offlineState,user);
    $('#session-action').textContent='切换岗位';
  }
  function authenticated() {
    $('#auth-gate').hidden=true;
    $('#shell').hidden=false;
    draft=state.drafts.find(item=>!item.savedId);
    if (draft) {raw=draft.raw;draftMode=draft.source==='ai'&&!settings.enabled?'rules':draft.source;visitContext=draft.visitId||'';}
    render();
  }
  async function boot() {
    try {
      if (offline) {
        const role=sessionStorage.getItem('petdesk-preview-role');
        if (!Object.hasOwn(store.roleNames,role)) return authView(false);
        activateOffline(role);
      } else {
        const session=await request('/api/session');
        if (!session.user) return authView(session.setupNeeded,session.smsMode||(session.recoverSms?'tencent':'off'));
        ({state,settings,user}=await request('/api/state'));
      }
      authenticated();
    } catch {
      loginFrame('工作台连接失败',escape(reconnectHelp),'<button type="button" class="button primary" id="retry-connection">重新连接</button>');
      $('#retry-connection').onclick=()=>location.reload();
    }
  }
  boot();
})();


