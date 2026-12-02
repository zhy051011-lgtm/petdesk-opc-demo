(function () {
  'use strict';
  const store=globalThis.PetDeskStore, vip=globalThis.PetDeskCoupons;
  const money=store.money;
  const brief=id=>String(id).slice(-8);
  const labels={agent:'门店智能体',home:'岗位工作台',schedule:'预约与工单',boarding:'寄养 SOP',customers:'客户与会员',coupons:'VIP 优惠券',orders:'订单与收款',inventory:'商品与库存',facilities:'设施与耗材',team:'排班与服务',reports:'经营报表',accounts:'账号与权限'};
  const protectedRoutes={team:['manager','owner'],reports:['manager','owner'],accounts:['owner'],ledger:['manager','owner']};
  const allowed=(route,user)=>!protectedRoutes[route]||protectedRoutes[route].includes(user.role);
  const iconMap={agent:'spark',home:'grid',schedule:'clock',boarding:'paw',customers:'users',coupons:'receipt',orders:'receipt',inventory:'box',facilities:'settings',team:'users',reports:'chart',accounts:'shield'};
  const roleViews={
    clerk:{title:'店员工作台',purpose:'接待顾客、安排预约、执行寄养照护和登记前台收款。',access:'预约与工单、寄养巡检、前台收款',boundary:'仅查看权限范围内订单，经营报表由店长和老板查看。',icon:'paw'},
    manager:{title:'店长工作台',purpose:'看全店经营数据，安排员工排班，复核异常和退款。',access:'全店报表、排班价目、退款和支出',boundary:'账号与权限及门店备份由老板管理。',icon:'chart'},
    owner:{title:'老板工作台',purpose:'看全店经营结果，分配岗位权限并管理数据备份。',access:'经营报表、账号权限、数据备份',boundary:'可创建或停用店长与店员账号。',icon:'shield'}
  };
  const canned=[
    ['门店简报','给我今天的门店简报'],
    ['今日预约','今天有哪些预约和在店服务？'],
    ['低库存','哪些商品需要补货？'],
    ['待收款','查看待收款订单'],
    ['发起预约','给摩卡明天上午 10 点预约基础洗护'],
    ['登记入库','给冻干零食入库 10 件，原因采购到货']
  ];

  function create(ctx) {
    const {escape:e,icon,button,link,badge,empty,field,head,section,operation,goToPet,showDialog,run,notify,render,request,complete,close}=ctx;
    const get=()=>ctx.state();
    const user=()=>ctx.user();
    const manager=()=>user().role!=='clerk';
    const getPet=id=>get().pets.find(item=>item.id===id);
    const getCustomer=id=>get().customers.find(item=>item.id===id);
    const person=id=>get().staff.find(item=>item.id===id)?.name||'未分配';
    const petName=id=>getPet(id)?.name||'无关联宠物';
    const customerName=id=>getCustomer(id)?.name||'散客';
    const dates=(start,end)=>start.slice(0,10)===end.slice(0,10)?start.slice(11)+'–'+end.slice(11):start.replace('T',' ')+' 至 '+end.replace('T',' ');
    const actions=(...buttons)=>'<div class="actions">'+buttons.filter(Boolean).join('')+'</div>';
    const act=(label,action,id='',look='outline',glyph='')=>button(label,'store-'+action,{look,glyph,extra:'data-id="'+e(id)+'"'});
    const card=(glyph,title,subtitle,content)=>'<section class="card">'+head(glyph,title,subtitle)+content+'</section>';
    const table=(titles,rows,placeholder)=>rows.length?'<div class="store-table-wrap"><table class="store-table"><thead><tr>'+titles.map(title=>'<th scope="col">'+e(title)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':empty(placeholder);
    const detail=(title,meta)=>'<strong>'+e(title)+'</strong><small>'+e(meta)+'</small>';
    const fakeNote=()=>'<span class="badge gray">演示工作区</span>';
    const grid=(...fields)=>'<div class="form-grid">'+fields.join('')+'</div>';
    const check=(label,name,value=false)=>'<label class="tick"><input type="checkbox" name="'+name+'" '+(value?'checked':'')+'>'+e(label)+'</label>';
    const select=(label,name,choices,value='',required=true)=>'<label class="field">'+e(label)+'<select name="'+name+'" '+(required?'required':'')+'><option value="">'+(required?'请选择':'可不选')+'</option>'+choices.map(([key,label])=>'<option value="'+e(key)+'" '+(value===key?'selected':'')+'>'+e(label)+'</option>').join('')+'</select></label>';
    const detailsField=(label,name,value='',options={})=>field(label,name,value,{...options,multiline:true,full:true});
    const orderFor=(state,visit)=>state.orders.find(order=>order.visitId===visit.id&&order.status!=='refunded');
    const visitsOpen=state=>state.visits.filter(visit=>visit.status==='done'&&!visit.hasOrder&&!orderFor(state,visit));
    let transcript=[], scheduleDate=store.day(), scheduleFilter='day', customerFilter='', orderFilter='all', inventoryQuery='',inventoryCategory='',
      rangeFrom=store.day(-6), rangeTo=store.day(), receiptOrder='', accounts=[], accountLoading=false;

    function stat(label,value,glyph,route,sub) {
      return '<a class="store-stat card" href="#'+route+'"><div><span class="section-icon">'+icon(glyph)+'</span><span>'+e(label)+'</span></div><strong>'+e(value)+'</strong><small>'+e(sub)+'</small></a>';
    }
    function visitLine(visit,buttons=true) {
      return '<div class="agenda-row"><span class="agenda-time">'+e(visit.start.slice(11))+'</span><div class="agenda-data"><strong>'+e(petName(visit.petId))+' · '+e(visit.serviceName)+'</strong><small>'+e(person(visit.staffId))+' · '+e(customerName(visit.customerId))+'</small></div>'+badge(store.visitStatus[visit.status],visit.status==='checked'?'amber':visit.status==='booked'?'gray':'')+(buttons?link('查看','schedule'):'')+'</div>';
    }
    function home() {
      const state=get();
      const role=user().role, view=roleViews[role];
      const visits=store.dayVisits(state);
      const pending=state.orders.filter(o=>o.status==='open');
      const low=store.lowStock(state);
      const entries=role==='owner'?[link('账号与权限','accounts','primary','shield'),link('经营报表','reports','outline','chart'),link('备份与设置','settings','outline','settings')]:
        role==='manager'?[link('经营报表','reports','primary','chart'),link('排班与服务','team','outline','users'),link('设施与耗材','facilities','outline','settings')]:
          [act('新建预约','visit','','primary','plus'),link('寄养巡检','boarding','outline','paw'),link('订单与收款','orders','outline','receipt')];
      const report=manager()?store.report(state,store.day(-6),store.day()):null;
      const indicators=report?
        stat('近 7 天实收',money(report.gross),'chart','reports',report.paid+' 笔收款')+
        stat('近 7 天现金净流入',money(report.net),'receipt','reports','扣除退款及登记支出'):
        stat('今日预约与在店',visits.length,'clock','schedule','含覆盖今日的寄养')+
        stat('待跟进事项',state.tasks.filter(t=>t.status==='open').length,'check','tasks','查看回访事项');
      const sample=ctx.offline||store.hasDemoFinance(state)?fakeNote():'';
      return '<section class="role-hero role-'+role+'"><div class="role-hero-copy"><p class="eyebrow">青禾宠店　'+e(store.day())+'</p><h1>'+e(view.title)+'</h1><p>'+e(view.purpose)+'</p>'+actions(...entries,link('门店智能体','agent','outline','spark'))+'</div><div class="role-overview"><span class="role-icon">'+icon(view.icon)+'</span><strong>'+e(view.access)+'</strong><p>'+e(view.boundary)+'</p>'+sample+'</div></section>'+
        '<div class="store-stats">'+indicators+stat('待收款订单',pending.length,'receipt','orders','待核实实际收款')+stat('低库存商品',low.length,'box','inventory','达到或低于预警值')+'</div>'+
        '<div class="store-columns">'+card('clock','今日服务安排',store.day(),visits.length?visits.slice(0,6).map(v=>visitLine(v)).join(''):empty('今天暂无安排。'))+
        card('box','库存预警','按商品的库存预警值判断',low.length?low.slice(0,6).map(p=>'<div class="agenda-row"><span class="section-icon">'+icon('box')+'</span><div class="agenda-data">'+detail(p.name,p.sku)+'</div>'+badge('剩 '+p.stock+' 件','amber')+'</div>').join(''):empty('没有低库存商品。'))+'</div>'+
        '<section class="card store-workflow">'+head('grid','从接待到回访')+'<div class="store-steps">'+[['customers','建客户档案'],['schedule','预约与签到'],['work','服务复核'],['orders','收款和出库'],['tasks','跟进回访']].map(([route,label])=>'<a href="#'+route+'">'+icon(iconMap[route]||'check')+'<span>'+label+'</span>'+icon('chevron')+'</a>').join('')+'</div></section>';
    }
    function agent() {
      const chips=canned.filter(([label])=>label!=='登记入库'||manager());
      const pending=get().orders.filter(o=>o.status==='open').length;
      const taskCount=get().tasks.filter(t=>t.status==='open').length;
      const messages=transcript.map(item=>{
        if (item.query) return '<div class="chat-bubble user-message"><span>你</span><p>'+e(item.query)+'</p></div>';
        return '<div class="chat-bubble agent-message"><span>'+icon('spark')+'门店智能体</span><strong>'+e(item.title)+'</strong><ul>'+item.lines.map(line=>'<li>'+e(line)+'</li>').join('')+'</ul>'+actions(item.confirmation&&!item.done?act('确认执行','agent-confirm',item.confirmation,'primary','check'):'',item.done?badge('已执行'):'',link(e(item.label),item.route))+'</div>';
      }).join('');
      return '<div class="agent-layout"><div class="agent-main"><section class="store-hero agent-hero"><div class="store-hero-copy"><p class="eyebrow">'+icon('spark')+'青禾宠店 · 门店智能体</p><h1>今天店里，<br>我能帮你做什么？</h1><p>查门店数据，或用一句话发起预约、签到、入库和收款登记。</p><span class="badge">'+e(store.roleNames[user().role])+' · 本地数据</span></div><img src="./grooming.webp" alt="金毛犬在宠店工作台上"></section>'+
      '<section class="card chat-panel">'+head('spark','门店对话','确认后才会写入业务记录。')+
      '<div class="prompt-chips">'+chips.map(([label,query])=>act(label,'agent-prompt',query,'subtle')).join('')+'</div>'+
      '<div class="chat-thread" id="chat-thread" aria-live="polite">'+messages+'</div>'+
      '<form id="store-agent-form" class="chat-form"><label class="visually-hidden" for="agent-query">输入门店问题</label><input id="agent-query" name="query" maxlength="220" placeholder="例如：给摩卡明天上午 10 点预约基础洗护" required><button type="submit" class="button primary">'+icon('arrow')+'发送</button></form><p class="inline-error" hidden></p></section></div>'+
      '<aside class="agent-aside">'+card('grid','门店现况',store.day(),'<div class="agent-counts"><a href="#schedule"><span>预约与在店</span><b>'+store.dayVisits(get()).length+'</b></a><a href="#orders"><span>待收款</span><b>'+pending+'</b></a><a href="#inventory"><span>库存预警</span><b>'+store.lowStock(get()).length+'</b></a><a href="#tasks"><span>待跟进</span><b>'+taskCount+'</b></a></div>')+
      card('shield','当前岗位',e(store.roleNames[user().role]),'<p class="block-copy">'+(manager()?'可查前台和经营数据。写入操作需确认。':'可查客户、工单、库存和岗位内订单。')+'</p>'+link('打开门店总览','home'))+'</aside></div>';
    }

    function schedule() {
      const state=get();
      const list=(scheduleFilter==='day'?state.visits.filter(v=>v.start.slice(0,10)<=scheduleDate&&v.end.slice(0,10)>=scheduleDate):state.visits).slice().sort((a,b)=>scheduleFilter==='day'?a.start.localeCompare(b.start):b.start.localeCompare(a.start));
      const active=list.filter(v=>v.status==='checked').length;
      const out=visitsOpen(state).length;
      const counts='<div class="agenda-counts">'+badge(list.length+' 条安排','gray')+badge(active+' 项服务中','amber')+badge(out+' 项待结算')+'</div>';
      return section('预约与工单','从预约、签到、服务入档到结算。支持跨日寄养安排。',act('新建预约','visit','','primary','plus'))+
        '<section class="card">'+head('clock','门店日程',scheduleFilter==='day'?e(scheduleDate):'全部日期')+
        '<div class="actions store-filters"><label class="field">查看日期<input id="schedule-date" type="date" value="'+e(scheduleDate)+'"></label>'+act('今天','schedule-today')+act(scheduleFilter==='day'?'查看全部':'仅看选中日期','schedule-filter')+counts+'</div>'+
        table(['时段','客户与宠物','员工及服务','状态','操作'],list.map(v=>[
          detail(scheduleFilter==='day'?dates(v.start,v.end):v.start.replace('T',' '),v.serviceType),
          detail(petName(v.petId),customerName(v.customerId)),
          detail(v.serviceName,person(v.staffId)+' · '+money(v.price)),
          badge(store.visitStatus[v.status],v.status==='checked'?'amber':v.status==='cancelled'?'gray':''),
          actions(
            v.status==='booked'&&v.serviceType!=='寄养'&&act('签到','visit-status',v.id,'primary'),
            v.status==='booked'&&act('改期','visit',v.id),
            v.status==='booked'&&act('取消预约','visit-cancel',v.id),
            v.status==='checked'&&v.serviceType!=='寄养'&&act('录服务并完工','complete',v.id,'primary'),
            v.serviceType==='寄养'&&act('寄养照护','open-boarding',v.id,['booked','checked'].includes(v.status)?'primary':'outline'),
            v.status==='done'&&(orderFor(state,v)?act('查看结算单','view-order',v.id):v.hasOrder?badge('已结算'):act('去结算','checkout',v.id,'primary')),
            v.status==='done'&&act('查看档案','open-pet',v.petId))
        ]),'在所选日期没有门店安排。')+'</section>';
    }
    function customerRows() {
      const state=get();
      const q=customerFilter.toLowerCase();
      const list=state.customers.map(c=>[c,state.pets.filter(p=>p.customerId===c.id)]).filter(([c,pets])=>!q||[c.name,c.phone,c.tier,...pets.map(p=>p.name)].some(x=>x.toLowerCase().includes(q)));
      return table(['客户','联系方式','宠物','门店操作'],list.map(([c,pets])=>[
        detail(c.name,[c.tier,c.note].filter(Boolean).join(' · ')),e(c.phone||'未登记'),
        pets.length?actions(...pets.map(p=>act(e(p.name)+' · '+p.species,'open-pet',p.id))):'待关联',
        actions(act('预约','customer-visit',c.id),act('添加宠物','pet',c.id),act('编辑客户','customer',c.id),
          c.tier==='VIP'&&button('查看券包','coupon-open',{extra:'data-id="'+e(c.id)+'"'}))
      ]),'没有匹配的客户档案。');
    }
    function customers() {
      const unlinked=get().pets.filter(p=>!p.customerId);
      return section('客户与会员','客户、宠物、到店预约与服务历史围绕同一份档案。',act('新增客户','customer','','primary','plus'))+
        '<section class="card">'+head('users','客户名录',get().customers.length+' 位客户')+'<label class="field store-search">查找客户或宠物<input id="customer-search" type="search" placeholder="姓名、联系方式或宠物名" value="'+e(customerFilter)+'"></label><div id="customer-results">'+customerRows()+'</div></section>'+
        (unlinked.length?card('paw','待关联的宠物','已有旧档案的宠物可补绑客户。',unlinked.map(p=>'<div class="agenda-row"><div class="agenda-data">'+detail(p.name,p.breed||p.species)+'</div>'+act('关联客户','link-pet',p.id)+'</div>').join('')):'');
    }
    function stockRows() {
      const products=get().products.filter(p=>(!inventoryCategory||p.category===inventoryCategory)&&
        [p.name,p.sku,p.category].some(word=>word.toLowerCase().includes(inventoryQuery)));
      return table(['商品','售价','库存','预警值','操作'],products.map(p=>[
        detail(p.name,p.sku+' · '+p.category),e(money(p.price)),badge(p.stock+' 件',p.stock<=p.minimum?'amber':''),e(p.minimum+' 件'),
        manager()?actions(act('入出库','stock',p.id,'primary'),act('编辑','product',p.id),!p.active?badge('已下架','gray'):''):(p.active?badge('销售中'):badge('已下架','gray'))
      ]),'未找到匹配的商品。');
    }
    function inventory() {
      const state=get();
      const active=state.products.filter(row=>row.active);
      const categories=[...new Set(state.products.map(p=>p.category))];
      return section('商品与库存','商品出售随订单记账扣减库存，库存变动可追溯。',link('设施与耗材','facilities')+(manager()?act('新增商品','product','','primary','plus'):'') )+
      '<div class="store-stats">'+stat('在售商品',active.length+' 种','box','inventory','含低库存商品')+
      stat('可售库存',active.reduce((n,p)=>n+p.stock,0)+' 件','box','inventory','所有在售商品合计')+
      stat('库存预警',store.lowStock(state).length+' 项','note','inventory','已达到补货阈值')+
      stat('零售分类',categories.length+' 类','grid','inventory','按 SKU 与类别筛选')+'</div>'+
      '<div class="store-stack">'+card('box','商品目录','',
        '<div class="actions store-filters"><label class="field">搜索商品<input id="stock-search" type="search" value="'+e(inventoryQuery)+'" placeholder="商品名或 SKU"></label>'+
        '<label class="field">商品分类<select id="stock-category"><option value="">全部分类</option>'+
        categories.map(name=>'<option value="'+e(name)+'" '+(inventoryCategory===name?'selected':'')+'>'+e(name)+'</option>').join('')+'</select></label></div>'+
        '<div id="stock-results">'+stockRows()+'</div>')+
      (manager()?card('note','最近库存变动','含销售、退货和人工调整',table(['商品','变动数量','变动后库存','原因','时间'],state.movements.slice(0,20).map(row=>[
        e(state.products.find(p=>p.id===row.productId)?.name||'商品'),e((row.qty>0?'+':'')+row.qty),e(row.balance),e(row.reason),e(ctx.briefTime(row.at))
      ]),'暂无库存变动。')):'')+'</div>';
    }
    function orderItems(o) {return o.lines.map(line=>line.name+' ×'+line.qty).join('、');}
    function receiptAmounts(order) {
      return '<div class="vip-receipt"><span>原价 '+e(money(order.total))+'</span>'+
        (order.coupon?'<span>'+e(order.coupon.name)+' −'+e(money(order.coupon.discount))+'<small>'+e(order.coupon.code)+(order.status==='refunded'?' · 已冲销':' · 已模拟核销')+'</small></span>':'')+
        '<strong>'+({open:'应收',paid:'实收',refunded:'已退'})[order.status]+' '+e(money(vip.paidAmount(order)))+'</strong></div>';
    }
    function orders() {
      const st=get(), open=visitsOpen(st);
      const rows=st.orders.filter(o=>orderFilter==='all'||o.status===orderFilter);
      const current=st.orders.find(o=>o.id===receiptOrder);
      return section('订单与收款','统一登记服务结算、零售订单、实收和退款。',act('新建零售订单','checkout','','primary','plus'))+
        '<div class="store-stack">'+(open.length?card('check','已完工待结算',open.length+' 笔',open.slice(0,8).map(v=>'<div class="agenda-row"><div class="agenda-data">'+detail(petName(v.petId)+' · '+v.serviceName,customerName(v.customerId)+' · '+money(v.price))+'</div>'+act('创建结算单','checkout',v.id,'primary')+'</div>').join('')):'')+
        (current?card('receipt','结算单 '+e(brief(current.id)),e(customerName(current.customerId))+' · '+e(store.orderStatus[current.status]),'<p class="block-copy">'+e(orderItems(current))+'</p>'+receiptAmounts(current)+actions(act('收起详情','order-hide'))):'')+
        card('receipt','订单列表',manager()?'查看门店全部订单':'显示待收款、本人订单与当日账目','<div class="actions store-filters">'+[['all','全部'],...Object.entries(store.orderStatus)].map(([id,label])=>act(label,'order-filter',id,id===orderFilter?'primary':'outline')).join('')+'</div>'+
        table(['订单与商品','客户','金额与方式','状态','操作'],rows.map(o=>[
          detail(orderItems(o),brief(o.id)+' · '+ctx.briefTime(o.at)),e(customerName(o.customerId)),detail(money(vip.paidAmount(o)),(o.method||'等待收款')+(o.coupon?' · VIP 已抵扣':'')),
          badge(store.orderStatus[o.status],o.status==='open'?'amber':o.status==='refunded'?'gray':''),
          actions(act('明细','order-detail',o.id),o.status==='open'&&act('登记已收款','pay',o.id,'primary'),o.status==='paid'&&manager()&&act('登记退款','refund',o.id))
        ]),'当前分类没有订单。'))+'</div>';
    }
    function team() {
      const st=get();
      return section('排班与服务','员工班次用于预约冲突检查，价目在预约时生成快照。')+
      '<div class="store-stack">'+card('users','员工排班',st.staff.length+' 位员工',actions(act('新增员工','staff','','primary','plus'))+
      table(['员工','每周排班','时段','状态','操作'],st.staff.map(s=>[detail(s.name,s.role),e(s.days.slice().sort().map(n=>store.shiftDays[n]).join('、')),e(s.start+'–'+s.end),badge(s.active?'可预约':'停用',s.active?'':'gray'),act('编辑班次','staff',s.id)]),'暂无员工。'))+
      card('note','服务价目',st.catalog.length+' 项服务',actions(act('新增服务','catalog','','primary','plus'))+
      table(['服务名称','标准时长','价格','状态','操作'],st.catalog.map(s=>[detail(s.name,s.type),e(s.minutes>=1440&&s.minutes%1440===0?s.minutes/1440+' 天':s.minutes+' 分钟'),e(money(s.price)),badge(s.active?'开放预约':'已停用',s.active?'':'gray'),act('编辑服务','catalog',s.id)]),'暂无服务价目。'))+'</div>';
    }
    function reports() {
      const st=get(), report=store.report(st,rangeFrom,rangeTo);
      const expenses=st.expenses.filter(x=>x.date>=rangeFrom&&x.date<=rangeTo);
      const end=Date.parse(rangeTo+'T00:00:00Z');
      const days=Array.from({length:7},(_,index)=>new Date(end-(6-index)*86400000).toISOString().slice(0,10)).filter(date=>date>=rangeFrom);
      const trend=days.map(date=>[date,store.report(st,date).gross]);
      const chartMax=Math.max(1,...trend.map(([,amount])=>amount));
      const sample=(ctx.offline||store.hasDemoFinance(st))?'<p class="report-sample">'+fakeNote()+' <span>包含虚构的收款、退款和支出流水，金额用于演示。</span></p>':'';
      return section('经营报表','按支付、退款和支出的发生日期核对门店现金流。',act('登记支出','expense','','primary','plus'))+
        sample+'<section class="card"><div class="actions report-ranges" aria-label="选择统计区间">'+act('今天','report-range','1','subtle')+act('近 7 天','report-range','7','subtle')+act('近 30 天','report-range','30','subtle')+'</div><form id="store-report-form" class="actions report-filter">'+field('开始日期','from',rangeFrom,{type:'date',required:true})+field('结束日期','to',rangeTo,{type:'date',required:true})+'<button class="button primary" type="submit">查询</button></form></section>'+
        '<div class="store-stats">'+stat('登记实收',money(report.gross),'receipt','orders',report.paid+' 笔收款 · 券抵扣 '+money(report.discount))+stat('登记退款',money(report.refunds),'receipt','orders','按退款日期统计实退金额')+stat('登记支出',money(report.spend),'note','reports','按实际发生日期')+stat('现金净流入',money(report.net),'chart','reports','实收减退款和登记支出')+'</div>'+
        '<div class="store-columns report-columns">'+card('chart','每日实收','所选区间末 '+trend.length+' 天',trend.map(([date,value])=>'<div class="method-row report-trend"><span>'+e(date.slice(5))+'</span><progress max="'+chartMax+'" value="'+value+'" aria-label="'+e(date+' 实收 '+money(value))+'"></progress><strong>'+e(money(value))+'</strong></div>').join(''))+
        '<div class="store-stack">'+card('chart','收款方式分布',rangeFrom+' 至 '+rangeTo,report.byMethod.map(([method,value])=>'<div class="method-row"><span>'+e(method)+'</span><progress max="'+Math.max(1,report.gross)+'" value="'+value+'" aria-label="'+e(method+' 实收 '+money(value))+'"></progress><strong>'+e(money(value))+'</strong></div>').join(''))+
        card('clock','服务情况','以预约开始日期统计','<div class="agent-counts"><a href="#schedule"><span>预约记录</span><b>'+report.visits+'</b></a><a href="#schedule"><span>已完成服务</span><b>'+report.completed+'</b></a></div>')+'</div></div>'+
        card('note','支出明细',expenses.length+' 笔',table(['用途','分类','日期','金额','备注'],expenses.map(x=>[e(x.name),e(x.category),e(x.date),e(money(x.amount)),e(x.note)]),'所选日期暂无支出。'));
    }
    function accountView() {
      if (ctx.offline) return section('账号与权限','离线 HTML 用于界面体验。正式账号和密码保存在本地服务。')+permissions();
      if (!accounts.length&&!accountLoading) {
        accountLoading=true;
        request('/api/accounts').then(data=>{accounts=data.accounts;if(location.hash==='#accounts')render();}).catch(error=>notify(error.message,true)).finally(()=>{accountLoading=false;});
      }
      return section('账号与权限','分配门店岗位，停用账号或重置密码。',act('新增账号','account','','primary','plus'))+
        '<div class="store-stack">'+permissions()+card('users','登录账号','账号权限由服务端验证',table(['账号','显示名称','岗位','状态','操作'],accounts.map(a=>[e(a.username),e(a.name),badge(store.roleNames[a.role]),badge(a.active?'启用':'停用',a.active?'':'gray'),act('编辑账号','account',a.username)]),'正在载入账号。'))+'</div>';
    }
    function permissions() {
      return card('shield','岗位权限','门店业务和智能体查询按登录岗位授权',table(['岗位','可用数据和操作'],[
        ['店员','客户、宠物、预约、工单、回访、商品可售库存和岗位范围内订单。可登记实际收款。'],
        ['店长','店员权限。额外管理排班、价目、商品、库存，查看全部订单与经营报表，可登记退款和支出。'],
        ['老板','全部门店功能。额外管理账号、导出与恢复门店备份、重置工作区。']
      ],''));
    }

    function modal(title,content,resolve,body='') {
      const form=showDialog(e(title),body,content);
      form.addEventListener('submit',event=>{
        event.preventDefault();
        run(event.submitter,async()=>{
          const data=new FormData(form);
          const message=await resolve(Object.fromEntries(data),form,data);
          close();
          render();
          notify(message||'已保存。');
        },form);
      });
      return form;
    }
    const write=(action,transform=(data)=>data)=>async(data,form,formData)=>{await operation(action,transform(data,form,formData));};
    function customerDialog(id) {
      const row=getCustomer(id);
      modal(row?'编辑客户':'新增客户',grid(field('客户称呼','name',row?.name,{required:true}),field('联系方式','phone',row?.phone,{type:'tel'}),select('会员等级','tier',store.tiers.map(t=>[t,t]),row?.tier||'普通'),detailsField('备注','note',row?.note)),write('customer.save',d=>({...d,id})));
    }
    function petDialog(customerId,id='') {
      const pet=getPet(id);
      modal(pet?'关联宠物档案':'新增宠物',grid(select('绑定客户','customerId',get().customers.map(c=>[c.id,c.name]),customerId),field('宠物名','name',pet?.name,{required:true}),select('类型','species',['犬','猫','其他'].map(t=>[t,t]),pet?.species),field('品种','breed',pet?.breed)),write('pet.save',d=>({...d,id})));
    }
    function visitDialog(id='',customerId='',boarding=false) {
      const st=get(), row=st.visits.find(v=>v.id===id);
      const options=st.customers.filter(c=>st.pets.some(p=>p.customerId===c.id));
      if (!options.length||!st.staff.some(s=>s.active)||!st.catalog.some(c=>c.active)) {
        notify('预约需要已关联宠物的客户、在班员工和可用服务。',true);
        return;
      }
      const defaultCustomer=row?.customerId||customerId||options[0].id;
      const serviceChoices=st.catalog.filter(s=>(s.active||s.id===row?.serviceId)&&(!boarding||s.type==='寄养')).map(s=>[s.id,s.name+' · '+money(s.price)+(s.type==='寄养'?' / 天':'')]);
      if (!serviceChoices.length) return notify('请先在服务价目中建立有效的寄养项目。',true);
      const date=scheduleDate>=store.day()?scheduleDate:store.day();
      const start=row?.start||date+'T10:00', serviceId=row?.serviceId||serviceChoices[0][0];
      const end=row?.end||store.plusMinutes(start,st.catalog.find(s=>s.id===serviceId).minutes);
      const petChoices=id=>st.pets.filter(p=>p.customerId===id).map(p=>[p.id,p.name+' · '+p.species]);
      const form=modal(row?'修改预约':boarding?'新建寄养预约':'新建预约',grid(select('客户','customerId',options.map(c=>[c.id,c.name+(boarding?' · '+c.tier:'')]),defaultCustomer),select('宠物','petId',petChoices(defaultCustomer),row?.petId||petChoices(defaultCustomer)[0]?.[0]),select('服务项目','serviceId',serviceChoices,serviceId),select('负责员工','staffId',st.staff.filter(s=>s.active||s.id===row?.staffId).map(s=>[s.id,s.name+' · '+s.start+'–'+s.end]),row?.staffId),field('到店时间','start',start,{type:'datetime-local',required:true}),field('结束时间','end',end,{type:'datetime-local',required:true}),detailsField('接待备注','note',row?.note)),async d=>{
        const visit=await operation('visit.save',{...d,id});
        scheduleDate=visit.start.slice(0,10);
        scheduleFilter='day';
        if (boarding) ctx.openBoarding(visit.id);
        else location.hash='schedule';
        return '预约已保存。';
      });
      form.elements.customerId.addEventListener('change',()=>{
        const choices=petChoices(form.elements.customerId.value);
        form.elements.petId.replaceChildren(...choices.map(([key,label])=>new Option(label,key)));
      });
      const updateEnd=()=>{
        const service=st.catalog.find(s=>s.id===form.elements.serviceId.value);
        if (service&&form.elements.start.value) form.elements.end.value=store.plusMinutes(form.elements.start.value,service.minutes);
      };
      form.elements.serviceId.addEventListener('change',updateEnd);
      form.elements.start.addEventListener('change',updateEnd);
    }
    function staffDialog(id) {
      const s=get().staff.find(item=>item.id===id);
      modal(s?'编辑班次':'新增员工',grid(field('员工姓名','name',s?.name,{required:true}),field('岗位','role',s?.role,{required:true}),field('班次开始','start',s?.start||'09:00',{type:'time',required:true}),field('班次结束','end',s?.end||'18:00',{type:'time',required:true}))+
        '<fieldset class="fieldset"><legend>每周工作日</legend><div class="shift-days">'+store.shiftDays.map((label,index)=>'<label class="tick"><input type="checkbox" name="days" value="'+index+'" '+(!s||s.days.includes(index)?'checked':'')+'>'+label+'</label>').join('')+'</div></fieldset>'+check('开放预约','active',s?.active??true),
        write('staff.save',(d,f,all)=>({...d,id,days:all.getAll('days'),active:f.elements.active.checked})));
    }
    function catalogDialog(id) {
      const s=get().catalog.find(item=>item.id===id);
      modal(s?'编辑服务':'新增服务',grid(field('服务名称','name',s?.name,{required:true}),select('类别','type',ctx.core.services.map(v=>[v,v]),s?.type),field('标准时长（分钟）','minutes',s?.minutes??60,{type:'number',required:true}),field('定价（元）','price',s?s.price/100:'',{required:true}))+check('开放预约','active',s?.active??true),
        write('catalog.save',(d,f)=>({...d,id,active:f.elements.active.checked})));
    }
    function productDialog(id) {
      const p=get().products.find(item=>item.id===id);
      modal(p?'编辑商品':'新增商品',grid(field('SKU','sku',p?.sku,{required:true}),field('商品名','name',p?.name,{required:true}),field('类别','category',p?.category),field('售价（元）','price',p?p.price/100:'',{required:true}),field('库存预警值','minimum',p?.minimum??3,{type:'number',required:true}))+check('可销售','active',p?.active??true),
        write('product.save',(d,f)=>({...d,id,active:f.elements.active.checked})));
    }
    function stockDialog(id) {
      const p=get().products.find(item=>item.id===id);
      if (!p) return;
      modal(p.name+' · 库存操作',grid(select('变动方向','direction',[['in','入库'],['out','出库']],'in'),field('数量','quantity',1,{type:'number',required:true}),detailsField('变动原因','reason','',{required:true})),write('inventory.adjust',d=>({...d,id,expectedStock:p.stock})),'<p>当前库存 '+e(p.stock)+' 件。</p>');
    }
    function checkout(visitId) {
      const st=get(), visit=st.visits.find(row=>row.id===visitId);
      const products=st.products.filter(p=>p.active&&p.stock>0);
      if (!visit&&!products.length) {notify('没有可销售商品。',true);return;}
      const rows=products.slice();
      const content=visit?'<p>'+e(petName(visit.petId)+' · '+visit.serviceName+' · '+money(visit.price))+'</p>':select('关联客户','customerId',st.customers.map(c=>[c.id,c.name+' · '+c.tier]),'',false);
      modal(visit?'创建服务结算单':'新建零售订单',content+
        (rows.length?'<fieldset class="fieldset"><legend>商品数量</legend><div class="checkout-items">'+rows.map(p=>'<label class="checkout-item"><span>'+e(p.name)+'</span><small>'+e(money(p.price))+' · 库存 '+p.stock+'</small><input aria-label="'+e(p.name)+'数量" type="number" name="'+e(p.id)+'" min="0" max="'+Math.min(p.stock,999)+'" step="1" value="0"></label>').join('')+'</div></fieldset>':''),
        async d=>{
          const order=await operation('order.create',{visitId,customerId:d.customerId,lines:rows.filter(p=>Number(d[p.id])>0).map(p=>({id:p.id,qty:d[p.id]}))});
          orderFilter='all'; receiptOrder=order.id; location.hash='orders';
          return '结算单已创建，等待实际收款。';
        });
    }
    function payment(id,refund) {
      const o=get().orders.find(row=>row.id===id);
      if (!o) return;
      if (refund) {
        modal('登记已退款',detailsField('退款原因','note','',{required:true})+check('商品已退回门店，恢复库存','restock',false),
          async(d,f)=>{const result=await operation('order.update',{...d,id,action:'refund',restock:f.elements.restock.checked});receiptOrder=result.id;return '退款已登记。';},
          '<p>确认已退还 '+e(money(vip.paidAmount(o)))+' 后登记。'+(o.coupon?'本次模拟核销将冲销，优惠券按原有效期和会员等级恢复。':'')+'</p>');
      } else {
        const st=get(), member=getCustomer(o.customerId), usable=vip.eligible(st,o);
        const entry=member?.tier==='VIP'?'<div class="vip-pay"><label class="field">VIP 券码（可选）<input name="couponCode" maxlength="50" autocomplete="off" placeholder="选择可用券，或输入券码"></label>'+
          (usable.length?'<div class="actions">'+usable.map(coupon=>'<button type="button" class="button outline" data-coupon-code="'+e(coupon.code)+'">'+
            e(coupon.name+' −'+money(coupon.amount))+'</button>').join('')+'</div>':'')+
          '<p class="hint" id="vip-payment-message" aria-live="polite"></p></div>':'';
        const form=modal('登记收款与模拟核销',entry+select('实际收款方式','method',store.methods.map(m=>[m,m])),
          async(d)=>{
            const result=await operation('order.update',{...d,id,action:'pay'});
            receiptOrder=result.id;
            return result.coupon?'已模拟核销 · 抵扣 '+money(result.coupon.discount)+' · 实收 '+money(vip.paidAmount(result)):'收款已登记。';
          },
          '<p>'+e(orderItems(o))+'。请核实已收到抵扣后的金额，再确认扣减商品库存。</p>'+
          '<p class="vip-payment-total" id="vip-payment-total" aria-live="polite">应收 '+e(money(o.total))+'</p>');
        if (!entry) return;
        const code=form.elements.couponCode, amount=document.getElementById('vip-payment-total'), message=document.getElementById('vip-payment-message');
        function preview() {
          const value=vip.normalize(code.value), coupon=usable.find(row=>row.code===value);
          amount.textContent=coupon?'模拟抵扣 '+money(coupon.amount)+' · 实收 '+money(o.total-coupon.amount):'应收 '+money(o.total);
          message.textContent=value&&!coupon?'此券不适用于当前订单，请核对绑定客户、适用范围、金额和状态。':'';
          code.setCustomValidity(value&&!coupon?'请使用适用于当前订单的券码。':'');
        }
        code.addEventListener('input',preview);
        for (const control of form.querySelectorAll('[data-coupon-code]')) control.onclick=()=>{code.value=control.dataset.couponCode;preview();};
      }
    }
    function expenseDialog() {
      modal('登记实际支出',grid(field('用途','name','',{required:true}),select('分类','category',['采购','耗材','房租水电','人工','其他'].map(v=>[v,v])),field('金额（元）','amount','',{required:true}),field('支出日期','date',store.day(),{type:'date',required:true}),detailsField('备注','note')),write('expense.add'));
    }
    function accountDialog(id) {
      const a=accounts.find(item=>item.username===id);
      modal(a?'编辑账号':'新增账号',grid(field('登录名','username',a?.username,{required:true,off:Boolean(a)}),field('显示名称','name',a?.name,{required:true}),
        select('岗位','role',(a?.role==='owner'?['owner']:['manager','clerk']).map(r=>[r,store.roleNames[r]]),a?.role||'clerk'),field(a?'重置密码（留空保留）':'初始密码','password','',{type:'password',required:!a,max:120}))+check('启用账号','active',a?.active??true),
        async(d,f)=>{({accounts}=await request('/api/accounts',{...d,username:a?.username||d.username,editing:Boolean(a),active:f.elements.active.checked}));});
    }

    async function ask(query) {
      const result=await operation('agent.ask',{query});
      transcript=[...transcript,{query},result].slice(-20);
      render();
      const thread=document.getElementById('chat-thread');
      if (thread) thread.scrollTop=thread.scrollHeight;
    }
    function action(target) {
      const name=target.dataset.action.slice(6), id=target.dataset.id||'';
      if (name==='agent-prompt') return run(target,()=>ask(id));
      if (name==='agent-confirm') return run(target,async()=>{
        await operation('agent.confirm',{id});
        transcript.find(item=>item.confirmation===id).done=true;
        render();notify('已按确认内容执行。');
      });
      if (name==='customer') return customerDialog(id);
      if (name==='pet') return petDialog(id);
      if (name==='link-pet') return petDialog('',id);
      if (name==='visit') return visitDialog(id);
      if (name==='boarding-visit') return visitDialog('','',true);
      if (name==='open-boarding') return ctx.openBoarding(id);
      if (name==='customer-visit') return visitDialog('',id);
      if (name==='schedule-today') {scheduleDate=store.day();scheduleFilter='day';return render();}
      if (name==='schedule-filter') {scheduleFilter=scheduleFilter==='day'?'all':'day';return render();}
      if (name==='visit-status'||name==='visit-cancel') {
        const status=name==='visit-status'?'checked':'cancelled';
        const visit=get().visits.find(row=>row.id===id);
        if (!visit) return;
        return modal(status==='checked'?'确认签到':'确认取消预约','',write('visit.status',()=>({id,status})),'<p>'+e(petName(visit.petId)+' · '+visit.serviceName+' · '+visit.start.replace('T',' '))+'</p>');
      }
      if (name==='complete') return complete(id);
      if (name==='open-pet') return goToPet(id);
      if (name==='team'||name==='staff') return staffDialog(id);
      if (name==='catalog') return catalogDialog(id);
      if (name==='product') return productDialog(id);
      if (name==='stock') return stockDialog(id);
      if (name==='checkout') return checkout(id);
      if (name==='pay'||name==='refund') return payment(id,name==='refund');
      if (name==='expense') return expenseDialog();
      if (name==='report-range'&&['1','7','30'].includes(id)) {rangeFrom=store.day(1-Number(id));rangeTo=store.day();return render();}
      if (name==='account') return accountDialog(id);
      if (name==='order-filter') {orderFilter=id;return render();}
      if (name==='order-detail') {receiptOrder=id;return render();}
      if (name==='order-hide') {receiptOrder='';return render();}
      if (name==='view-order') {
        receiptOrder=get().orders.find(o=>o.visitId===id&&o.status!=='refunded')?.id||'';
        orderFilter='all';location.hash='orders';
      }
    }
    function submit(event) {
      const form=event.target;
      if (form.id==='store-agent-form') {
        event.preventDefault();
        return run(event.submitter,()=>ask(form.elements.query.value));
      }
      if (form.id==='store-report-form') {
        event.preventDefault();
        if (form.elements.from.value>form.elements.to.value) return notify('开始日期不得晚于结束日期。',true);
        rangeFrom=form.elements.from.value;rangeTo=form.elements.to.value;render();
      }
    }
    function input(target) {
      if (target.id==='customer-search') {customerFilter=target.value;document.getElementById('customer-results').innerHTML=customerRows();}
      if (target.id==='stock-search') {inventoryQuery=target.value.trim().toLowerCase();document.getElementById('stock-results').innerHTML=stockRows();}
    }
    function change(target) {
      if (target.id==='schedule-date'&&target.value) {scheduleDate=target.value;scheduleFilter='day';render();}
      if (target.id==='stock-category') {inventoryCategory=target.value;document.getElementById('stock-results').innerHTML=stockRows();}
    }
    return {renderers:{agent,home,schedule,customers,inventory,orders,team,reports,accounts:accountView},action,submit,input,change};
  }
  globalThis.PetDeskStoreUi={labels,roleViews,protectedRoutes,allowed,create};
})();
