(function () {
  'use strict';
  const care=typeof module==='object'&&module.exports?require('./care.js'):globalThis.PetDeskCare;
  const vip=typeof module==='object'&&module.exports?require('./coupons.js'):globalThis.PetDeskCoupons;
  const keys = ['customers','staff','catalog','products','visits','orders','movements','expenses',...care.keys,...vip.keys];
  const roleNames = {clerk:'店员',manager:'店长',owner:'老板'};
  const tiers = ['普通','会员','VIP'];
  const methods = ['微信','支付宝','现金','银行卡','其他'];
  const visitStatus = {booked:'已预约',checked:'服务中',done:'已完成',cancelled:'已取消'};
  const orderStatus = {open:'待收款',paid:'已收款',refunded:'已退款'};
  const shiftDays = ['周日','周一','周二','周三','周四','周五','周六'];
  const demoFinancePrefix='DEMO-FIN-';
  const now = () => new Date().toISOString();
  const key = prefix => prefix + '-' + care.randomId();
  const day = (offset=0) => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date(Date.now()+offset*86400000));
  const localDay = iso => typeof iso === 'string' && iso.length > 10 ? new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date(iso)) : '';
  const text = (value,size=100) => typeof value==='string'?value.trim().slice(0,size):'';
  const fail = (message,status=400) => { throw Object.assign(new Error(message),{status}); };
  const validDate = date => typeof date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10)===date;
  const minute = value => typeof value==='string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)?Number(value.slice(0,2))*60+Number(value.slice(3)):-1;
  const duration = (start,end) => Math.round((Date.parse(end+'+08:00')-Date.parse(start+'+08:00'))/60000);
  const validSlot = value => typeof value==='string' && value.length===16 && validDate(value.slice(0,10)) && value[10]==='T' && minute(value.slice(11))>=0;
  const money = cents => '¥'+(cents/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
  const count = (value, max=100000) => {
    if (!/^\d+$/.test(String(value??'')) || Number(value)>max) fail('请输入有效整数。');
    return Number(value);
  };
  function cents(value) {
    const s=String(value??'').trim();
    if (!/^\d{1,7}(\.\d{1,2})?$/.test(s)) fail('金额最多保留两位小数。');
    const [whole,fraction='']=s.split('.');
    return Number(whole)*100+Number(fraction.padEnd(2,'0'));
  }
  function need(value,message,max) {
    const result=text(value,max);
    if (!result) fail(message);
    return result;
  }
  function find(items,id,message='记录不存在。') {
    const item=items.find(row=>row.id===id);
    if (!item) fail(message,404);
    return item;
  }
  function change(state,action,description) {
    state.events.unshift({id:key('EV'),at:now(),action,description});
  }
  function ensure(state) {
    for (const collection of keys) if (state[collection]===undefined) state[collection]=[];
    return state;
  }

  function seed(state) {
    ensure(state);
    const at='2026-11-25T01:00:00.000Z';
    const constDate=day();
    state.customers.push({id:'C-XU',name:'许女士',phone:'',tier:'会员',note:'演示档案｜偏好工作日预约',at},{id:'C-CHEN',name:'陈先生',phone:'',tier:'普通',note:'演示档案｜接宠前先联系',at});
    state.pets.find(p=>p.id==='PET-MOKA').customerId='C-XU';
    state.pets.find(p=>p.id==='PET-DUDU').customerId='C-CHEN';
    state.staff.push({id:'S-LIN',name:'小林',role:'美容师',start:'09:00',end:'19:00',days:[0,1,2,3,4,5,6],active:true,at},{id:'S-ZHOU',name:'小周',role:'门店助理',start:'10:00',end:'20:00',days:[0,1,2,3,4,5,6],active:true,at});
    state.catalog.push({id:'V-WASH',name:'犬只基础洗护',type:'基础洗护',price:8800,minutes:60,active:true,at},{id:'V-TRIM',name:'宠物美容修剪',type:'美容修剪',price:15800,minutes:90,active:true,at},{id:'V-BOARD',name:'标准寄养',type:'寄养',price:12000,minutes:1440,active:true,at});
    const products=[
      ['P-SHAMPOO','CARE-001','温和洗护用品','洗护护理',5900,96,24],
      ['P-TREATS','FOOD-002','冻干零食','食品零食',2900,2,4],
      ['P-BRUSH','CARE-003','软针梳','洗护护理',4900,48,12],
      ['P-CATFOOD','FOOD-004','全价成猫主粮 2kg','食品零食',12900,72,20],
      ['P-DOGFOOD','FOOD-005','小型犬主粮 3kg','食品零食',16800,54,15],
      ['P-CAN','FOOD-006','猫用湿粮罐头','食品零食',1590,246,80],
      ['P-CHEW','FOOD-007','犬用洁齿零食','食品零食',3590,118,24],
      ['P-LITTER','DAILY-008','豆腐猫砂补充装','日用清洁',2900,162,45],
      ['P-WIPES','DAILY-009','宠物湿巾 80 抽','日用清洁',2400,134,36],
      ['P-DISPOSAL','DAILY-010','便携拾便袋补充包','日用清洁',1990,114,30],
      ['P-EAR','CARE-011','日常耳部清洁液','洗护护理',3990,18,20],
      ['P-PAW','CARE-012','宠物足部清洁泡沫','洗护护理',4590,42,12],
      ['P-HARNESS','GEAR-013','轻量胸背带','出行用品',8900,37,10],
      ['P-BOWL','GEAR-014','折叠随行水碗','出行用品',2990,63,16],
      ['P-LEASH','GEAR-015','反光牵引绳','出行用品',6900,44,12],
      ['P-TOY','FUN-016','棉绳磨牙玩具','玩具用品',2900,83,20]
    ];
    state.products.push(...products.map(([id,sku,name,category,price,stock,minimum])=>({id,sku,name,category,price,stock,minimum,active:true,at})));
    state.visits.push({id:'A-MOKA',petId:'PET-MOKA',customerId:'C-XU',serviceId:'V-WASH',serviceName:'犬只基础洗护',serviceType:'基础洗护',price:8800,staffId:'S-LIN',start:constDate+'T10:00',end:constDate+'T11:00',status:'booked',note:'演示预约｜关注换毛情况',recordId:'',at},{id:'A-DUDU',petId:'PET-DUDU',customerId:'C-CHEN',serviceId:'V-TRIM',serviceName:'宠物美容修剪',serviceType:'美容修剪',price:15800,staffId:'S-ZHOU',start:constDate+'T14:30',end:constDate+'T16:00',status:'booked',note:'演示预约',recordId:'',at});
    for (const [index,product] of state.products.entries()) {
      const moved=3+index%9;
      state.movements.push({id:'M-'+product.id,productId:product.id,qty:product.stock+moved,balance:product.stock+moved,reason:'演示期初盘点',orderId:'',at:new Date(day(-30)+'T09:00:00+08:00').toISOString()});
      state.movements.push({id:'M-SALE-'+product.id,productId:product.id,qty:-moved,balance:product.stock,reason:'演示陈列样品与试用领用',orderId:'',at:new Date(day(-1)+'T15:10:00+08:00').toISOString()});
    }
    state.movements.sort((a,b)=>b.at.localeCompare(a.at));
    care.seed(state);
    vip.seed(state);
    seedFinance(state);
    return state;
  }

  function seedFinance(state) {
    const stamp=(date,time)=>new Date(date+'T'+time+':00+08:00').toISOString();
    const kinds=[['日常补货','商品采购',46200],['洗护耗材','门店耗材',17600],['笼位清洁','清洁维护',13800],['寄养消毒','门店耗材',10900]];
    const customers=Array.from({length:18},(_,index)=>{
      const id=demoFinancePrefix+'C-'+index;
      const name='演示顾客 '+String(index+1).padStart(2,'0');
      const createdAt=stamp(day(-30),'09:00');
      state.customers.push({id,name,phone:'',tier:index%3===0?'VIP':'会员',note:'演示档案｜报表样例',at:createdAt});
      state.pets.push({id:id+'-PET',customerId:id,name:'样例宠物 '+String(index+1).padStart(2,'0'),species:'犬',breed:'',createdAt});
      return id;
    });
    for (let offset=0;offset<30;offset++) {
      const date=day(-offset);
      const prefix=demoFinancePrefix+date+'-';
      const weekday=new Date(date+'T12:00:00+08:00').getUTCDay();
      const count=4+offset%4+(weekday===0||weekday===6?2:0);
      for (let index=0;index<count;index++) {
        const service=state.catalog[(offset+index)%3];
        const customerId=customers[(offset*5+index)%customers.length];
        const qty=service.type==='寄养'?2+(offset+index)%4:1;
        const refunded=index===0&&offset%5===1;
        const visitId=service.type!=='寄养'&&index<2?prefix+'V-'+index:'';
        let paidAt=stamp(date,`${String(9+Math.floor(index/2)).padStart(2,'0')}:${index%2?'40':'10'}`);
        if (visitId) {
          const start=date+(index===0?'T12:00':'T15:00');
          const end=plusMinutes(start,service.minutes);
          const recordId=visitId+'-REC';
          paidAt=new Date(end+':00+08:00').toISOString();
          state.visits.push({id:visitId,petId:customerId+'-PET',customerId,serviceId:service.id,serviceName:service.name,
            serviceType:service.type,price:service.price,staffId:index===0?'S-LIN':'S-ZHOU',start,end,
            status:'done',note:'虚构经营样例',recordId,completedAt:paidAt,at:stamp(date,'09:00')});
          state.records.push({id:recordId,visitId,petId:customerId+'-PET',type:service.type,serviceDate:date,
            observation:'已按预约完成服务，供路演体验。',raw:'虚构经营样例',reviewer:index===0?'小林':'小周',source:'manual',risk:false,savedAt:paidAt});
        }
        state.orders.push({id:prefix+'O-'+index,visitId,customerId,creator:'演示样例',at:paidAt,paidAt,method:methods[(offset+index*2)%4],
          status:refunded?'refunded':'paid',total:qty*service.price,lines:[{kind:'service',id:service.id,name:service.name,qty,price:service.price}],
          ...(refunded&&{refundedAt:stamp(date,'17:10'),refundNote:'虚构经营样例，服务调整退款',restocked:false})});
      }
      if (offset%3!==2) {
        const [name,category,amount]=kinds[offset%kinds.length];
        state.expenses.push({id:prefix+'E',name,category,amount,date,note:'虚构经营样例',at:stamp(date,'11:20')});
      }
    }
  }

  function put(items,body,existing) {
    if (existing) Object.assign(existing,body);
    else items.unshift(body);
    return body;
  }
  function saveCustomer(state,args) {
    const name=need(args.name,'请填写客户姓名。',50);
    const phone=text(args.phone,30);
    const tier=checkTier(args.tier);
    const existing=args.id?find(state.customers,args.id):null;
    if (phone && state.customers.some(row=>row.phone===phone && row.id!==args.id)) fail('该联系方式已登记，请检查现有客户。',409);
    return put(state.customers,{id:existing?.id||key('CUS'),name,phone,tier,note:text(args.note,600),at:existing?.at||now()},existing);
  }
  function checkTier(value) {
    if (!tiers.includes(value)) fail('请选择会员等级。');
    return value;
  }
  function savePet(state,args) {
    const customer=find(state.customers,args.customerId,'请选择客户档案。');
    const name=need(args.name,'请填写宠物姓名。',40);
    if (!['犬','猫','其他'].includes(args.species)) fail('请选择宠物类型。');
    const old=args.id?find(state.pets,args.id):null;
    if (old && old.customerId && old.customerId!==customer.id && (state.visits.some(visit=>visit.petId===old.id)||state.petPhotos.some(photo=>photo.petId===old.id))) fail('该宠物已有预约或照片留档，保留原客户关联。',409);
    return put(state.pets,{...old,id:old?.id||key('PET'),name,customerId:customer.id,species:args.species,breed:text(args.breed,50),createdAt:old?.createdAt||now()},old);
  }
  function saveStaff(state,args) {
    const start=minute(args.start), end=minute(args.end);
    const days=Array.isArray(args.days)?[...new Set(args.days.map(Number))]:[];
    if (start<0 || end<=start || !days.length || days.some(n=>!Number.isInteger(n)||n<0||n>6)) fail('请核对工作日及班次开始、结束时间。');
    const old=args.id?find(state.staff,args.id):null;
    const item={id:old?.id||key('EMP'),name:need(args.name,'请填写员工姓名。',50),role:need(args.role,'请填写岗位。',50),start:args.start,end:args.end,days,active:args.active!==false,at:old?.at||now()};
    return put(state.staff,item,old);
  }
  function saveCatalog(state,args) {
    if (!['基础洗护','精致洗护','美容修剪','寄养','到店服务','其他'].includes(args.type)) fail('请选择服务类别。');
    const minutes=count(args.minutes,10080);
    if (minutes<15 || minutes%15!==0 || (args.type!=='寄养' && minutes>720)) fail('服务时长须为 15 分钟的倍数。');
    const old=args.id?find(state.catalog,args.id):null;
    return put(state.catalog,{id:old?.id||key('SRV'),name:need(args.name,'请填写服务名称。',60),type:args.type,price:cents(args.price),minutes,active:args.active!==false,at:old?.at||now()},old);
  }
  function saveProduct(state,args) {
    const old=args.id?find(state.products,args.id):null;
    const sku=need(args.sku,'请填写 SKU。',40).toUpperCase();
    if (state.products.some(product=>product.sku===sku && product.id!==args.id)) fail('SKU 已存在。',409);
    const product={id:old?.id||key('PRO'),sku,name:need(args.name,'请填写商品名称。',60),category:text(args.category,40)||'其他',price:cents(args.price),minimum:count(args.minimum),stock:old?.stock||0,active:args.active!==false,at:old?.at||now()};
    return put(state.products,product,old);
  }
  function stockMove(state,product,qty,reason,orderId='') {
    if (product.stock+qty<0 || product.stock+qty>1000000) fail('商品「'+product.name+'」库存不足或超出上限。',409);
    product.stock+=qty;
    state.movements.unshift({id:key('MOV'),productId:product.id,qty,balance:product.stock,reason,orderId,at:now()});
  }
  function adjustStock(state,args) {
    const product=find(state.products,args.id,'商品不存在。');
    if (args.expectedStock!==undefined && args.expectedStock!==product.stock) fail('库存已变化，请重新查看并确认。',409);
    const quantity=count(args.quantity);
    if (!quantity || !['in','out'].includes(args.direction)) fail('请选择入库/出库并填写数量。');
    stockMove(state,product,args.direction==='in'?quantity:-quantity,need(args.reason,'请填写库存调整原因。',150));
    return product;
  }
  function saveVisit(state,args) {
    const customer=find(state.customers,args.customerId,'请选择客户。');
    const pet=find(state.pets,args.petId,'请选择宠物。');
    const service=find(state.catalog,args.serviceId,'请选择服务。');
    const staff=find(state.staff,args.staffId,'请选择服务员工。');
    const old=args.id?find(state.visits,args.id):null;
    if (old && old.status!=='booked') fail('仅已预约订单可改期。',409);
    if (pet.customerId!==customer.id) fail('所选宠物不属于该客户。');
    if (!service.active || !staff.active) fail('该服务或员工当前不可预约。');
    if (args.expectedPrice!==undefined && args.expectedPrice!==service.price) fail('服务价格已变化，请重新确认预约。',409);
    if (!validSlot(args.start)||!validSlot(args.end)||duration(args.start,args.end)<15) fail('请核对有效的到店及结束时间。');
    const firstDay=args.start.slice(0,10);
    const weekday=new Date(firstDay).getUTCDay();
    const firstMinute=minute(args.start.slice(11));
    const endMinute=minute(args.end.slice(11));
    if (!staff.days.includes(weekday) || firstMinute<minute(staff.start) || firstMinute>=minute(staff.end)) fail('到店时间超出员工班次。');
    if (service.type==='寄养') {
      const lastDay=new Date(args.end.slice(0,10)).getUTCDay();
      if (duration(args.start,args.end)>43200 || !staff.days.includes(lastDay) || endMinute<minute(staff.start) || endMinute>minute(staff.end)) fail('寄养需在 30 天内，并在排定班次办理交接。');
    } else {
      if (firstDay!==args.end.slice(0,10) || endMinute>minute(staff.end)) fail('服务时段须安排在当天员工班次内。');
      if (duration(args.start,args.end)<service.minutes) fail('预约时段短于该服务的标准时长。');
    }
    const overlap=(a,b,c,d)=>a<d&&c<b;
    if (state.visits.some(item=>{
      if (item.id===args.id || !['booked','checked'].includes(item.status)) return false;
      if (item.petId===pet.id) return overlap(args.start,args.end,item.start,item.end);
      if (item.staffId!==staff.id) return false;
      const windows=(type,start,end)=>type==='寄养'?[[start,plusMinutes(start,15)],[end,plusMinutes(end,15)]]:[[start,end]];
      return windows(service.type,args.start,args.end).some(([a,b])=>windows(item.serviceType,item.start,item.end).some(([c,d])=>overlap(a,b,c,d)));
    })) fail('该员工或宠物在重叠时段已有安排。',409);
    const sameService=old?.serviceId===service.id;
    const boarding=service.type==='寄养';
    const rate=sameService?(old.boardingRate??old.price):service.price;
    const price=boarding?rate*care.countNights(args.start,args.end):rate;
    const visit={id:old?.id||key('APT'),petId:pet.id,customerId:customer.id,serviceId:service.id,serviceName:service.name,serviceType:service.type,
      price,staffId:staff.id,start:args.start,end:args.end,status:'booked',note:text(args.note,500),recordId:'',at:old?.at||now()};
    if (boarding) visit.boardingRate=rate;
    const profile=old&&care.card(state,old.id);
    const photos=old&&care.pictures(state,old.id);
    if ((profile||photos?.length)&&(!boarding||old.petId!==visit.petId)) fail('已有寄养照护单或照片，请保留原宠物及寄养类型。',409);
    if (profile) care.checkRoom(state,visit,profile.roomId);
    if (old) delete old.boardingRate;
    return put(state.visits,visit,old);
  }
  function plusMinutes(slot,minutes) {
    return new Date(Date.parse(slot+'Z')+minutes*60000).toISOString().slice(0,16);
  }
  function updateVisit(state,args) {
    const visit=find(state.visits,args.id);
    if (args.status==='checked'&&care.isBoarding(visit)) fail('寄养请在寄养 SOP 页面核对入住照片及照护单。',409);
    if (args.status==='checked' && visit.status==='booked') visit.status='checked';
    else if (args.status==='cancelled' && visit.status==='booked') visit.status='cancelled';
    else fail('当前预约状态不支持此操作。',409);
    return visit;
  }
  function visitForRecord(state,id) {
    if (!id) return null;
    const visit=find(state.visits,id,'关联的预约已不存在。');
    if (care.isBoarding(visit)) fail('寄养工单请在寄养 SOP 页面完成离店交接。',409);
    if (visit.status!=='checked') fail('仅已签到的工单可提交服务记录。',409);
    return visit;
  }
  function finishVisit(visit,record) {
    visit.status='done';
    visit.recordId=record.id;
    visit.completedAt=record.savedAt;
    record.visitId=visit.id;
  }

  function createOrder(state,args,user) {
    const visit=args.visitId?find(state.visits,args.visitId,'工单不存在。'):null;
    if (visit && visit.status!=='done') fail('请先完成服务并审核入档。',409);
    const existing=visit&&state.orders.find(order=>order.visitId===visit.id && order.status!=='refunded');
    if (existing) fail('该工单已有结算单，请在收银台打开原单。',409);
    const customer=visit?find(state.customers,visit.customerId):args.customerId?find(state.customers,args.customerId):null;
    const lines=visit?[{kind:'service',id:visit.serviceId,name:visit.serviceName,qty:1,price:visit.price}]:[];
    const quantities=new Map();
    if (!Array.isArray(args.lines) || args.lines.length>30) fail('商品明细不正确。');
    for (const row of args.lines) {
      const product=find(state.products,row?.id,'商品不存在。');
      if (!product.active) fail('商品已下架。',409);
      quantities.set(product.id,(quantities.get(product.id)||0)+count(row.qty,999));
    }
    for (const [id,qty] of quantities) {
      const product=find(state.products,id);
      if (!qty || qty>product.stock) fail('商品「'+product.name+'」库存不足或数量无效。',409);
      lines.push({kind:'product',id,name:product.name,qty,price:product.price});
    }
    if (!lines.length) fail('请加入至少一件商品，或选择已完成工单。');
    const total=lines.reduce((sum,line)=>sum+line.qty*line.price,0);
    if (total>10000000000) fail('订单金额超出单笔登记上限。');
    const order={id:key('ORD'),visitId:visit?.id||'',customerId:customer?.id||'',lines,total,status:'open',method:'',creator:user.username,at:now()};
    state.orders.unshift(order);
    return order;
  }
  function updateOrder(state,args,user) {
    const order=find(state.orders,args.id);
    const products=order.lines.filter(line=>line.kind==='product');
    if (args.action==='pay') {
      if (!methods.includes(args.method)) fail('请选择已实际收到的款项方式。');
      if (order.status!=='open') fail('只有待收款的订单可以记账。',409);
      for (const line of products) if (find(state.products,line.id).stock<line.qty) fail('库存已变化，请在收款前处理缺货。',409);
      vip.applyToOrder(state,order,args.couponCode,user);
      for (const line of products) stockMove(state,find(state.products,line.id),-line.qty,'订单出库',order.id);
      order.status='paid';
      order.method=args.method;
      order.paidAt=now();
    } else if (args.action==='refund' && order.status==='paid') {
      const refundNote=need(args.note,'请填写退款原因。',150);
      vip.reverseOrder(state,order,user);
      if (args.restock===true) for (const line of products) stockMove(state,find(state.products,line.id),line.qty,'退款退货入库',order.id);
      order.status='refunded';
      order.refundedAt=now();
      order.refundNote=refundNote;
      order.restocked=args.restock===true;
    } else fail('当前订单状态不支持此操作。',409);
    return order;
  }
  function addExpense(state,args) {
    if (!validDate(args.date) || args.date>day()) fail('请填写已实际发生的支出日期。');
    const amount=cents(args.amount);
    if (!amount) fail('请输入大于零的支出金额。');
    const item={id:key('EXP'),name:need(args.name,'请填写用途。',80),category:need(args.category,'请选择支出分类。',50),amount,date:args.date,note:text(args.note,300),at:now()};
    state.expenses.unshift(item);
    return item;
  }

  const handlers={
    'customer.save':saveCustomer,'pet.save':savePet,'staff.save':saveStaff,'catalog.save':saveCatalog,'product.save':saveProduct,
    'inventory.adjust':adjustStock,'visit.save':saveVisit,'visit.status':updateVisit,'order.create':createOrder,'order.update':updateOrder,'expense.add':addExpense,
    ...care.handlers,...vip.handlers
  };
  const managerActions=new Set(['staff.save','catalog.save','product.save','inventory.adjust','expense.add','ledger.add',...care.managerOnly,...Object.keys(vip.handlers)]);
  function authorize(action,args,user) {
    if (!Object.hasOwn(roleNames,user?.role)) fail('请登录门店账号。',401);
    if (['backup.import','demo.reset'].includes(action) && user.role!=='owner') fail('此操作仅老板可用。',403);
    if (user.role==='clerk' && (managerActions.has(action) || (action==='order.update' && args.action==='refund') || (action==='facility.log'&&care.restrictedLog(args)))) fail('此操作需要店长或老板权限。',403);
  }
  function visibleOrder(order,user) {
    return user.role!=='clerk' || order.status==='open'||order.creator===user.username||[order.at,order.paidAt,order.refundedAt].some(date=>localDay(date)===day());
  }
  function apply(state,action,args,user) {
    const handler=Object.hasOwn(handlers,action)&&handlers[action];
    if (!handler) fail('操作不存在。',404);
    if (action==='order.update' && !visibleOrder(find(state.orders,args.id),user)) fail('当前岗位无法访问此订单。',403);
    const value=handler(state,args,user);
    const descriptions={'customer.save':'保存客户档案','pet.save':'保存宠物档案','staff.save':'更新员工排班','catalog.save':'更新服务价目','product.save':'更新商品','inventory.adjust':'调整库存','visit.save':'保存预约','visit.status':'更新预约状态','order.create':'新建订单','order.update':'更新订单账目','expense.add':'登记门店支出',
      'boarding.plan':'保存寄养照护单','boarding.admit':'办理寄养入住','boarding.round':'登记寄养巡检','boarding.resolve':'复核寄养异常','boarding.checkout':'完成寄养交接','photo.add':'上传宠物状态照片','facility.save':'更新设施耗材档案','facility.log':'登记设施耗材变动',
      'coupon.template':'保存 VIP 券模板','coupon.issue':'发放 VIP 优惠券','coupon.void':'作废 VIP 优惠券'};
    change(state,action,descriptions[action]+' · '+(value.name||value.serviceName||value.id));
    if (user.role==='clerk'&&action==='facility.log') {
      const {loss,...visible}=value;
      return visible;
    }
    return value;
  }
  function forRole(state,user) {
    ensure(state);
    if (user.role!=='clerk') return state;
    const events=state.events.filter(event=>!managerActions.has(event.action) && event.action!=='order.update');
    const orders=state.orders.filter(order=>visibleOrder(order,user)).map(({refundNote, ...order})=>order);
    const settled=new Set(state.orders.filter(order=>order.status!=='refunded').map(order=>order.visitId));
    const visits=state.visits.map(visit=>({...visit,hasOrder:settled.has(visit.id)}));
    return {...state,...care.forClerk(state,user),...vip.forClerk(state),visits,orders,movements:[],expenses:[],ledger:[],events};
  }
  function report(state,from=day(),to=from) {
    const within=date=>date&&date>=from&&date<=to;
    const paid=state.orders.filter(o=>within(localDay(o.paidAt)));
    const gross=paid.reduce((sum,o)=>sum+vip.paidAmount(o),0);
    const discount=paid.reduce((sum,o)=>sum+(o.coupon?.discount||0),0);
    const refunds=state.orders.filter(o=>within(localDay(o.refundedAt))).reduce((sum,o)=>sum+vip.paidAmount(o),0);
    const spend=state.expenses.filter(e=>within(e.date)).reduce((sum,e)=>sum+e.amount,0);
    const visits=state.visits.filter(v=>within(v.start.slice(0,10)));
    return {gross,discount,refunds,spend,net:gross-refunds-spend,visits:visits.length,completed:visits.filter(v=>v.status==='done').length,paid:paid.length,byMethod:methods.map(method=>[method,paid.filter(o=>o.method===method).reduce((s,o)=>s+vip.paidAmount(o),0)])};
  }

  const hasDemoFinance=state=>state.orders.some(order=>order.id.startsWith(demoFinancePrefix));
  const lowStock=state=>state.products.filter(p=>p.active&&p.stock<=p.minimum);
  const dayVisits=(state,date=day())=>state.visits.filter(v=>v.status!=='cancelled'&&v.start.slice(0,10)<=date&&v.end.slice(0,10)>=date).sort((a,b)=>a.start.localeCompare(b.start));

  function assistant(state,query,user) {
    const q=need(query,'请输入门店问题。',220);
    state=forRole(state,user);
    const answer=(title,lines,route,label)=>({title,lines,route,label,date:day()});
    const today=day(), tomorrow=day(1), canManage=user.role!=='clerk';
    if (/优惠券|优惠卷|核销|券码/.test(q)) {
      const named=state.customers.filter(row=>q.includes(row.name)).map(row=>row.id);
      const pets=state.pets.filter(row=>q.includes(row.name)).map(row=>row.customerId);
      const customers=[...named,...pets];
      const available=state.coupons.filter(row=>vip.status(state,row)==='available'&&(!customers.length||customers.includes(row.customerId)));
      const lines=available.slice(0,6).map(row=>row.name+' · '+(state.customers.find(customer=>customer.id===row.customerId)?.name||'VIP')+' · 满 '+money(row.minimum)+' 减 '+money(row.amount)+' · 至 '+row.expires);
      return answer('VIP 优惠券',lines.length?lines:['没有匹配的可用券。'],'coupons','打开 VIP 优惠券');
    }
    if (/耗材|损耗|笼位|笼子|设施|仪器|巡检|寄养|状态照片/.test(q)) {
      if (/耗材|损耗|设施|仪器/.test(q)&&!/寄养|巡检/.test(q)) {
        const usage=care.usageToday(state,today);
        const flagged=state.facilities.filter(asset=>asset.status!=='retired'&&care.alerts(asset));
        const lines=usage.slice(0,5).map(({asset,used,lost})=>asset.name+' · 日常 '+used+' '+asset.unit+' · 损耗 '+lost+' '+asset.unit);
        if (canManage&&usage.some(row=>row.amount)) lines.push('今日意外损耗估值 '+money(usage.reduce((sum,row)=>sum+row.amount,0))+'。');
        if (flagged.length) lines.push('需要处理 '+flagged.length+' 项：'+flagged.slice(0,4).map(asset=>asset.name).join('、')+'。');
        return answer(canManage?'设施与耗材概况':'设施状态与本人登记',lines.length?lines:['当前没有匹配的耗材流水或设施预警。'],'facilities','打开设施与耗材');
      }
      const matched=state.pets.filter(pet=>q.includes(pet.name));
      const list=state.visits.filter(visit=>care.isBoarding(visit)&&visit.status!=='cancelled'&&
        (matched.length?matched.some(pet=>pet.id===visit.petId):visit.status==='checked'||dayVisits(state,/明天/.test(q)?tomorrow:today).includes(visit)));
      return answer('寄养与交接',list.length?list.slice(0,8).map(visit=>{
        const profile=care.card(state,visit.id);
        const room=state.facilities.find(row=>row.id===profile?.roomId)?.name||'未分配笼位';
        const pending=profile?.rounds.filter(row=>row.issue&&!row.resolution).length||0;
        return (state.pets.find(row=>row.id===visit.petId)?.name||'宠物')+' · '+room+' · '+({booked:'待入住',checked:'在住',done:'已离店'})[visit.status]+
          ' · '+care.pictures(state,visit.id).length+' 张留档'+(pending?' · '+pending+' 条异常待复核':'');
      }):['没有匹配的寄养记录。'],'boarding','打开寄养工作台');
    }
    if (/收入|利润|流水|营收|支出|报表|实收|经营/.test(q)) {
      if (!canManage) return answer('经营数据需要店长或老板查看',['你仍可查看权限范围内的订单与收款状态。'],'orders','打开收银订单');
      const period=/明天/.test(q)?[tomorrow,tomorrow]:/7天|一周|近七/.test(q)?[day(-6),today]:[today,today];
      const r=report(state,...period);
      return answer('实收与支出 '+period.join(' 至 '),['实收 '+money(r.gross)+'，退款 '+money(r.refunds)+'。','登记支出 '+money(r.spend)+'，现金净流入 '+money(r.net)+'。','数据来自门店已登记的收退款与支出。'],'reports','打开经营报表');
    }
    if (/库存|缺货|补货|商品/.test(q)) {
      const products=state.products.filter(product=>q.includes(product.name)||q.toUpperCase().includes(product.sku)).slice(0,6);
      if (products.length) return answer('商品库存',products.map(p=>p.name+' · 现有 '+p.stock+' 件 · '+money(p.price)),'inventory','打开商品库存');
      const rows=lowStock(state).slice(0,6);
      return answer('库存预警',rows.length?rows.map(p=>p.name+' · 现有 '+p.stock+'，预警值 '+p.minimum):['当前没有触发阈值的商品。'],'inventory','打开商品库存');
    }
    if (/排班|班次|谁在班|值班/.test(q)) {
      const date=/明天/.test(q)?tomorrow:today;
      const weekday=new Date(date).getUTCDay();
      const named=state.staff.filter(s=>q.includes(s.name));
      const available=(named.length?named:state.staff).filter(s=>s.active&&s.days.includes(weekday));
      return answer(date+' 员工班次',available.length?available.slice(0,8).map(s=>s.name+' · '+s.role+' · '+s.start+'–'+s.end):['当前没有匹配的上班安排。'],canManage?'team':'schedule',canManage?'打开排班':'打开预约');
    }
    if (/价目|价格|多少钱|服务项目/.test(q)) {
      const named=state.catalog.filter(s=>q.includes(s.name)||q.includes(s.type));
      const available=(named.length?named:state.catalog).filter(s=>s.active).slice(0,8);
      return answer('门店服务价目',available.length?available.map(s=>s.name+' · '+money(s.price)+' · '+(s.type==='寄养'?s.minutes/60+' 小时':s.minutes+' 分钟')):['暂无有效服务价目。'],canManage?'team':'schedule',canManage?'打开服务价目':'打开预约');
    }
    if (/预约|签到|寄养|到店|工单/.test(q)) {
      const date=/明天/.test(q)?tomorrow:today;
      const list=dayVisits(state,date).slice(0,6);
      return answer(date+' 预约与在店',list.length?list.map(v=>v.start.slice(11)+' · '+(state.pets.find(p=>p.id===v.petId)?.name||'宠物')+' · '+v.serviceName+' · '+visitStatus[v.status]):['这一天没有预约或跨日寄养安排。'],'schedule','打开预约与工单');
    }
    if (/客户|会员|档案|宠物/.test(q)) {
      const matches=state.customers.filter(c=>q.includes(c.name)).slice(0,5);
      const pets=state.pets.filter(p=>q.includes(p.name)).slice(0,5);
      return answer('客户和宠物档案',matches.length||pets.length?[...matches.map(c=>c.name+' · '+c.tier+' · '+state.pets.filter(p=>p.customerId===c.id).length+' 只宠物'),...pets.map(p=>p.name+' · '+p.species+' · '+state.records.filter(r=>r.petId===p.id).length+' 条服务记录')]:['现有 '+state.customers.length+' 位客户、'+state.pets.length+' 只宠物。可输入客户姓名或宠物名。'],'customers','打开客户档案');
    }
    if (/订单|收款|退款|结账/.test(q)) {
      const pets=state.pets.filter(p=>q.includes(p.name));
      const linked=new Set(state.visits.filter(v=>pets.some(p=>p.id===v.petId)).map(v=>v.id));
      const exact=state.orders.filter(o=>q.includes(o.id)||q.includes(o.id.slice(-8))||linked.has(o.visitId));
      const orders=pets.length||exact.length?exact:state.orders.filter(o=>o.status==='open');
      return answer(pets.length||exact.length?'匹配订单':'待收款订单',orders.length?orders.slice(0,6).map(o=>o.lines.map(l=>l.name).join('、')+' · '+money(vip.paidAmount(o))+' · '+orderStatus[o.status]):['当前权限下没有匹配订单。'],'orders','打开收银订单');
    }
    if (/回访|跟进|待办/.test(q)) {
      const tasks=state.tasks.filter(t=>t.status==='open').sort((a,b)=>a.due.localeCompare(b.due));
      return answer('内部跟进待办',tasks.length?tasks.slice(0,6).map(t=>t.due+' · '+t.title+' · '+t.owner):['当前没有未处理待办。'],'tasks','打开跟进待办');
    }
    return answer('今日门店简报',['预约或在店 '+dayVisits(state).length+'，待收款 '+state.orders.filter(o=>o.status==='open').length+'。','低库存 '+lowStock(state).length+' 种，待跟进 '+state.tasks.filter(t=>t.status==='open').length+' 项。',canManage?'今日登记实收 '+money(report(state).gross)+'。':'可继续查预约、库存、订单或回访。'],'home','打开门店总览');
  }

  function plan(state,query,user) {
    const q=need(query,'请输入门店问题。',220);
    const answer=(title,lines,route,label)=>({title,lines,route,label,date:day()});
    const propose=(title,lines,action,args,route,label)=>({...answer(title,lines,route,label),proposal:{action,args}});
    if (/优惠券|优惠卷|券码|核销|VIP-[A-Z0-9-]+/i.test(q)&&/收款|付款|结账|抵扣|核销/.test(q)&&!/查|多少|哪些|状态/.test(q)) {
      return answer('请在收银台核对券后确认',['打开待收款订单，选择或输入 VIP 券码，核对抵扣后金额，再登记模拟核销。'],'orders','打开收银订单');
    }
    const pets=state.pets.filter(pet=>q.includes(pet.name));
    if (/开药|处方|药量|用药|怎么治|呼吸困难|抽搐|昏迷/.test(q)) return answer('请交由人工处理',['涉及诊疗、用药或紧急情况。请联系具备资质的兽医，并按门店流程记录异常。'],'work','打开服务工作台');
    if (/入库/.test(q) && /[0-9]/.test(q)) {
      if (user.role==='clerk') return answer('入库需要店长或老板权限',['你可以查看现有库存和预警。'],'inventory','打开库存');
      const products=state.products.filter(product=>q.includes(product.name)||q.toUpperCase().includes(product.sku));
      const qty=q.match(/(\d+)\s*(?:件|袋|瓶|盒|个)/)?.[1];
      const reason=text(q.match(/(?:原因|备注|因)\s*[：:]?\s*(.+)/)?.[1],150);
      if (products.length!==1||!qty||!reason) return answer('还需要入库信息',['请给出唯一的商品名或 SKU、数量和原因。例如：给冻干零食入库 10 件，原因采购到货。'],'inventory','查看商品');
      const product=products[0];
      return propose('确认入库 · '+product.name,['增加 '+qty+' 件，目前 '+product.stock+' 件，预计 '+(product.stock+Number(qty))+' 件。','入库原因：'+reason],'inventory.adjust',{id:product.id,direction:'in',quantity:qty,reason,expectedStock:product.stock},'inventory','打开库存');
    }
    if (/签到/.test(q)&&!/查看|查询|多少|还有谁/.test(q)&&pets.length) {
      const visits=state.visits.filter(visit=>visit.status==='booked'&&visit.start.slice(0,10)===day()&&pets.some(pet=>pet.id===visit.petId));
      if (visits.length!==1) return answer('需要确认是哪一单',['今天没有唯一匹配的待签到预约。请在列表按预约时间确认。'],'schedule','打开预约列表');
      const visit=visits[0];
      if (care.isBoarding(visit)) return answer('请办理寄养入住',['请在寄养 SOP 核对照护和照片后办理入住。'],'boarding','打开寄养工作台');
      return propose('确认签到 · '+pets.find(pet=>pet.id===visit.petId).name,[visit.start.replace('T',' ')+' · '+visit.serviceName,'确认后订单进入服务中，可以录入服务原文。'],'visit.status',{id:visit.id,status:'checked'},'schedule','打开服务工单');
    }
    if (/预约|约个|约一下/.test(q) && (pets.length||/(给|帮).{1,12}(约|预约)/.test(q)) && !/查|看看|有哪些|多少/.test(q)) {
      if (pets.length!==1 || !pets[0].customerId) return answer('请先确认宠物与客户',['需要唯一的已关联客户的宠物档案。同名宠物请在预约表单中按客户选择。'],'customers','打开客户档案');
      const pet=pets[0];
      const available=state.catalog.filter(item=>item.active);
      const direct=available.filter(item=>q.includes(item.name));
      const services=direct.length?direct:available.filter(item=>q.includes(item.type)||(/洗护/.test(q)&&item.type==='基础洗护'));
      const date=q.match(/\d{4}-\d{2}-\d{2}/)?.[0]||(/后天/.test(q)?day(2):/明天/.test(q)?day(1):/今天/.test(q)?day():'');
      const clock=q.match(/(凌晨|早上|上午|中午|下午|晚上)?\s*(\d{1,2})(?:[:：](\d{2})|\s*[点时](半|\d{1,2})?)/);
      let hour=Number(clock?.[2]), mins=clock?.[3]||clock?.[4]||'0';
      if (/下午|晚上|中午/.test(clock?.[1]||'')&&hour<12) hour+=12;
      if (mins==='半') mins='30';
      const start=date+'T'+String(hour).padStart(2,'0')+':'+mins.padStart(2,'0');
      if (services.length!==1||!validSlot(start)) return answer('还需要预约日期、时间和服务',['例如：给摩卡明天上午 10 点预约基础洗护。'],'schedule','打开预约表单');
      if (date<day()) return answer('请选择预约日期',['对话预约支持今天或之后的日期。'],'schedule','打开预约');
      const service=services[0];
      const candidates=state.staff.filter(member=>member.active);
      const named=candidates.filter(member=>q.includes(member.name));
      const end=plusMinutes(start,service.minutes);
      for (const staff of named.length?named:candidates) {
        const args={customerId:pet.customerId,petId:pet.id,staffId:staff.id,serviceId:service.id,start,end,note:'经门店智能体确认登记',expectedPrice:service.price};
        try { saveVisit(structuredClone(state),args); }
        catch { continue; }
        return propose('确认预约 · '+pet.name,[start.replace('T',' ')+' 至 '+end.replace('T',' '),service.name+' · '+staff.name+' · '+money(service.price)],'visit.save',args,'schedule','打开预约与工单');
      }
      return answer('这个时间没有可安排的员工',['时段可能与班次或已有预约冲突。请换一个时间，或到预约页检查排班。'],'schedule','打开预约与工单');
    }
    if (/已收[款到]|登记收款|记为已收/.test(q)) {
      const method=methods.find(item=>q.includes(item));
      const pending=state.orders.filter(order=>order.status==='open'&&visibleOrder(order,user));
      const matches=pending.filter(order=>q.includes(order.id)||q.includes(order.id.slice(-8))||(order.visitId&&pets.some(pet=>state.visits.find(visit=>visit.id===order.visitId)?.petId===pet.id)));
      const order=matches.length===1?matches[0]:matches.length===0&&pending.length===1&&/唯一/.test(q)?pending[0]:null;
      if (!order||!method) return answer('还需要订单与实际支付方式',['请输入订单末 8 位、或唯一能匹配的宠物名，并说明微信、支付宝、现金等方式。'],'orders','打开收银订单');
      return propose('确认登记已收款 · '+money(order.total),['订单 '+order.id.slice(-8)+' · '+method,'请核对款项已经实际收到。确认后记账，并扣减商品库存。'],'order.update',{id:order.id,action:'pay',method},'orders','打开收银订单');
    }
    if (/完成/.test(q) && /回访|跟进|待办/.test(q) && !/查看|查询|多少/.test(q)) {
      const tasks=state.tasks.filter(task=>task.status==='open'&&(q.includes(task.title)||q.includes(task.id.slice(-8))||pets.some(pet=>pet.id===task.petId)));
      if (tasks.length!==1) return answer('请确定具体待办',['可说“完成摩卡的回访待办”。如果该宠物有多条待办，请用待办名称。'],'tasks','打开跟进待办');
      const task=tasks[0];
      return propose('确认完成 · '+task.title,[task.due+' · '+task.owner,'确认后保留完成时间和原待办依据。'],'task.update',{id:task.id,version:task.version,action:'done'},'tasks','打开跟进待办');
    }
    if (/结账|结算/.test(q) && pets.length===1 && !/查|看|多少/.test(q)) {
      const booked=new Set(state.orders.filter(o=>o.visitId&&o.status!=='refunded').map(o=>o.visitId));
      const visits=state.visits.filter(v=>v.petId===pets[0].id&&v.status==='done'&&!booked.has(v.id));
      if (visits.length!==1) return answer('需要确认待结算工单',['请到收银台核对是否已复核完工、是否已经结算。如果有零售商品，也可在收银台一并加入。'],'orders','打开收银台');
      const visit=visits[0];
      return propose('确认创建结算单 · '+pets[0].name,[visit.serviceName+' · '+money(visit.price),'先建立待收款单，在实际收到款项后再登记。'],'order.create',{visitId:visit.id,lines:[]},'orders','打开收银台');
    }
    return assistant(state,q,user);
  }

  function validate(state) {
    const requireRows=(collection,check)=>{
      const rows=state[collection];
      if (!Array.isArray(rows)||rows.length>5000) fail('备份中的门店数据不完整。');
      const ids=new Set();
      for (const row of rows) {
        if (!row||typeof row.id!=='string'||!/^[-\w]{1,100}$/.test(row.id)||ids.has(row.id)||!check(row)) fail('门店备份存在无效或重复记录。');
        ids.add(row.id);
      }
      return ids;
    };
    const words=(row,fields)=>fields.every(field=>typeof row[field]==='string'&&row[field].length<=1000);
    const finite=(n,max=10000000000)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
    const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
    const base=(r,f)=>words(r,f)&&date(r.at);
    const ids={};
    ids.customers=requireRows('customers',r=>base(r,['name','phone','note'])&&tiers.includes(r.tier));
    ids.staff=requireRows('staff',r=>base(r,['name','role'])&&minute(r.start)>=0&&minute(r.end)>minute(r.start)&&Array.isArray(r.days)&&r.days.length>=1&&r.days.length<=7&&r.days.every(n=>Number.isInteger(n)&&n>=0&&n<=6)&&typeof r.active==='boolean');
    ids.catalog=requireRows('catalog',r=>base(r,['name','type'])&&finite(r.price)&&finite(r.minutes,10080)&&r.minutes>=15&&typeof r.active==='boolean');
    ids.products=requireRows('products',r=>base(r,['sku','name','category'])&&finite(r.price)&&finite(r.stock,1000000)&&finite(r.minimum,100000)&&typeof r.active==='boolean');
    const pets=new Map(state.pets.map(p=>[p.id,p]));
    const records=new Map(state.records.map(r=>[r.id,r]));
    if (state.pets.some(p=>p.customerId&&!ids.customers.has(p.customerId))) fail('宠物档案关联了不存在的客户。');
    ids.visits=requireRows('visits',r=>base(r,['serviceName','serviceType','note','recordId'])&&ids.staff.has(r.staffId)&&ids.catalog.has(r.serviceId)&&ids.customers.has(r.customerId)&&pets.get(r.petId)?.customerId===r.customerId&&validSlot(r.start)&&validSlot(r.end)&&r.end>r.start&&finite(r.price)&&Object.hasOwn(visitStatus,r.status)&&(r.status==='done'?records.get(r.recordId)?.visitId===r.id&&records.get(r.recordId)?.petId===r.petId&&date(r.completedAt):r.recordId===''));
    if (state.records.some(r=>r.visitId&&!state.visits.some(v=>v.id===r.visitId&&v.recordId===r.id))) fail('服务记录关联了不存在的工单。');
    ids.orders=requireRows('orders',r=>base(r,['creator','method'])&&(!r.visitId||ids.visits.has(r.visitId))&&(!r.customerId||ids.customers.has(r.customerId))&&Object.hasOwn(orderStatus,r.status)&&finite(r.total)&&Array.isArray(r.lines)&&r.lines.length>0&&r.lines.length<=31&&r.lines.every(l=>l&&words(l,['name'])&&finite(l.price)&&finite(l.qty,30000)&&l.qty>0&&(l.kind==='product'?ids.products.has(l.id):l.kind==='service'&&ids.catalog.has(l.id)))&&r.total===r.lines.reduce((sum,l)=>sum+l.qty*l.price,0)&&(r.status==='open'||(methods.includes(r.method)&&date(r.paidAt)))&&(r.status!=='refunded'||(date(r.refundedAt)&&words(r,['refundNote'])&&typeof r.restocked==='boolean')));
    requireRows('movements',r=>base(r,['reason'])&&ids.products.has(r.productId)&&(!r.orderId||ids.orders.has(r.orderId))&&Number.isSafeInteger(r.qty)&&Math.abs(r.qty)<=1000000&&finite(r.balance,1000000));
    requireRows('expenses',r=>base(r,['name','category','note'])&&finite(r.amount)&&r.amount>0&&validDate(r.date));
    care.validate(state);
    vip.validate(state);
  }

  const store={keys,roleNames,tiers,methods,visitStatus,orderStatus,shiftDays,day,localDay,money,plusMinutes,ensure,seed,validate,authorize,apply,forRole,visitForRecord,finishVisit,report,hasDemoFinance,lowStock,dayVisits,assistant,plan,randomId:care.randomId};
  if (typeof module==='object'&&module.exports) module.exports=store;
  else globalThis.PetDeskStore=store;
})();
