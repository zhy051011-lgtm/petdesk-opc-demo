(function () {
  'use strict';

  const {randomId}=typeof module==='object'&&module.exports?require('./care.js'):globalThis.PetDeskCare;

  const keys=['couponTemplates','coupons','couponEvents'];
  const scopes={all:'全店消费',boarding:'寄养服务',service:'到店服务',retail:'零售商品'};
  const statuses={available:'待使用',used:'已核销',void:'已作废',expired:'已过期',ineligible:'会员资格变更'};
  const events={issued:'发券',redeemed:'模拟核销',reversed:'退款冲销',voided:'作废'};
  const day=(offset=0)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date(Date.now()+offset*86400000));
  const now=()=>new Date().toISOString();
  const id=prefix=>prefix+'-'+randomId();
  const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
  const clean=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
  const paidAmount=order=>order.total-(order.coupon?.discount||0);
  const customer=(state,key)=>state.customers.find(row=>row.id===key);
  const lookup=(state,code)=>state.coupons.find(row=>row.code===code);
  const normalize=value=>typeof value==='string'?value.trim().toUpperCase():'';
  const event=(state,coupon,action,user,orderId='',note='')=>{
    state.couponEvents.unshift({id:id('CPE'),couponId:coupon.id,action,orderId,note,by:user.username,actor:user.name||user.username,at:now()});
  };

  function status(state,coupon,date=day()) {
    if (coupon.voidedAt) return 'void';
    if (coupon.orderId) return 'used';
    if (coupon.expires<date) return 'expired';
    if (customer(state,coupon.customerId)?.tier!=='VIP') return 'ineligible';
    return 'available';
  }
  function scopedSubtotal(state,order,scope) {
    if (scope==='all') return order.total;
    const serviceType=state.visits.find(row=>row.id===order.visitId)?.serviceType;
    return order.lines.filter(line=>scope==='retail'?line.kind==='product':
      line.kind==='service'&&(scope!=='boarding'||serviceType==='寄养')).reduce((sum,line)=>sum+line.price*line.qty,0);
  }
  function orderMatch(state,order,coupon) {
    return order.status==='open'&&order.customerId===coupon.customerId&&status(state,coupon)==='available'&&
      scopedSubtotal(state,order,coupon.scope)>=coupon.minimum;
  }
  const eligible=(state,order)=>state.coupons.filter(coupon=>orderMatch(state,order,coupon));

  function applyToOrder(state,order,value,user) {
    if (value===undefined||value==='') return;
    if (typeof value!=='string') fail('请填写有效券码。');
    const code=normalize(value);
    if (!code) return;
    const coupon=lookup(state,code);
    if (!coupon) fail('找不到此优惠券，请核对券码。',404);
    if (order.customerId!==coupon.customerId) fail('此券仅适用于发券时绑定的 VIP 客户。',409);
    const current=status(state,coupon);
    if (current!=='available') fail('此券当前为「'+statuses[current]+'」，无法核销。',409);
    if (!orderMatch(state,order,coupon)) fail('此订单的适用消费金额未达到该券门槛。',409);
    order.coupon={id:coupon.id,code:coupon.code,name:coupon.name,discount:coupon.amount};
    coupon.orderId=order.id;
    event(state,coupon,'redeemed',user,order.id);
  }
  function reverseOrder(state,order,user) {
    if (!order.coupon) return;
    const coupon=state.coupons.find(row=>row.id===order.coupon.id);
    if (!coupon||coupon.orderId!==order.id) fail('优惠券核销记录与订单不一致。',409);
    coupon.orderId='';
    event(state,coupon,'reversed',user,order.id,'整单退款已撤销本次模拟核销。可用性按原有效期和会员资格判断。');
  }
  function cash(value) {
    const text=String(value??'').trim();
    if (!/^\d{1,6}(?:\.\d{1,2})?$/.test(text)) fail('请填写有效金额，最多两位小数。');
    const [units,fraction='']=text.split('.');
    return Number(units)*100+Number(fraction.padEnd(2,'0'));
  }
  function saveTemplate(state,args) {
    const name=clean(args.name,60);
    const amount=cash(args.amount), minimum=cash(args.minimum), validDays=Number(args.validDays);
    if (!name||!Object.hasOwn(scopes,args.scope)) fail('请填写券名称和适用消费范围。');
    if (amount<1||minimum<=amount) fail('消费门槛须大于抵扣金额。');
    if (!Number.isInteger(validDays)||validDays<1||validDays>365) fail('有效天数须在 1 至 365 天内。');
    const existing=state.couponTemplates.find(row=>row.id===args.id);
    if (args.id&&!existing) fail('优惠券模板不存在。',404);
    const template={id:existing?.id||id('CPT'),name,scope:args.scope,amount,minimum,validDays,active:args.active!==false,at:existing?.at||now()};
    if (existing) Object.assign(existing,template);
    else state.couponTemplates.unshift(template);
    return template;
  }
  function issue(state,args,user) {
    const template=state.couponTemplates.find(row=>row.id===args.templateId);
    if (!template?.active) fail('请选择已启用的券模板。',409);
    if (customer(state,args.customerId)?.tier!=='VIP') fail('请先在客户档案确认 VIP 等级。',409);
    let code;
    do {code='VIP-'+randomId().replaceAll('-','').slice(0,12).toUpperCase();} while (lookup(state,code));
    const coupon={id:id('CP'),code,
      templateId:template.id,customerId:args.customerId,name:template.name,scope:template.scope,amount:template.amount,minimum:template.minimum,
      expires:day(template.validDays-1),orderId:'',voidedAt:'',at:now()};
    state.coupons.unshift(coupon);
    event(state,coupon,'issued',user);
    return coupon;
  }
  function voidCoupon(state,args,user) {
    const coupon=state.coupons.find(row=>row.id===args.id);
    const reason=clean(args.note,200);
    if (!coupon) fail('此优惠券不存在。',404);
    if (!reason) fail('请填写作废原因。');
    if (!['available','ineligible'].includes(status(state,coupon))) fail('仅未核销且未过期的优惠券可以作废。',409);
    coupon.voidedAt=now();
    event(state,coupon,'voided',user,'',reason);
    return coupon;
  }
  const handlers={'coupon.template':saveTemplate,'coupon.issue':issue,'coupon.void':voidCoupon};
  const forClerk=state=>({
    couponTemplates:[],coupons:state.coupons.filter(coupon=>status(state,coupon)==='available'),couponEvents:[]
  });

  function seed(state) {
    if (state.couponTemplates.length||state.coupons.length||state.couponEvents.length) return;
    const fixture=[
      ['BOARD','VIP 寄养体验券','boarding',5000,30000,'C-NAIGAI'],
      ['FLEX','VIP 全店消费券','all',3000,15000,'C-NUOMI'],
      ['SHOP','VIP 零售满减券','retail',2000,10000,'C-TAOTAO']
    ];
    const at=new Date(day()+'T08:30:00+08:00').toISOString();
    for (const [code,name,scope,amount,minimum,customerId] of fixture) {
      const template={id:'CPT-DEMO-'+code,name,scope,amount,minimum,validDays:30,active:true,at};
      state.couponTemplates.push(template);
      const demo=customer(state,customerId);
      if (demo?.tier!=='VIP'||!demo.note.startsWith('演示档案｜')) continue;
      const coupon={id:'CP-DEMO-'+code,code:'VIP-DEMO-'+code,templateId:template.id,customerId,name,scope,amount,minimum,
        expires:day(29),orderId:'',voidedAt:'',at};
      state.coupons.push(coupon);
      state.couponEvents.push({id:'CPE-DEMO-'+code,couponId:coupon.id,action:'issued',orderId:'',note:'虚构路演样例',by:'demo',actor:'演示样例',at});
    }
    const visit=state.visits.find(row=>row.id==='APT-DEMO-NAIGAI'&&row.status==='done'&&row.customerId==='C-NAIGAI');
    if (visit&&state.coupons.some(row=>row.id==='CP-DEMO-BOARD')&&!state.orders.some(row=>row.visitId===visit.id||row.id==='ORD-DEMO-BOARD')) {
      state.orders.push({id:'ORD-DEMO-BOARD',visitId:visit.id,customerId:visit.customerId,
        lines:[{kind:'service',id:visit.serviceId,name:visit.serviceName,qty:1,price:visit.price}],
        total:visit.price,status:'open',method:'',creator:'demo',at});
    }
  }
  const words=(row,fields)=>fields.every(key=>typeof row[key]==='string'&&row[key].length<=300);
  const timestamp=value=>typeof value==='string'&&Number.isFinite(Date.parse(value));
  const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&timestamp(value)&&new Date(value).toISOString().startsWith(value);
  const terms=row=>words(row,['name'])&&Object.hasOwn(scopes,row.scope)&&Number.isSafeInteger(row.amount)&&
    row.amount>0&&Number.isSafeInteger(row.minimum)&&row.minimum>row.amount;
  function validate(state) {
    function unique(rows,check) {
      if (!Array.isArray(rows)||rows.length>5000) fail('优惠券备份不完整。');
      const map=new Map();
      for (const row of rows) {
        if (!row||typeof row.id!=='string'||!/^[-\w]{1,100}$/.test(row.id)||map.has(row.id)||!check(row)) fail('优惠券备份含无效或重复记录。');
        map.set(row.id,row);
      }
      return map;
    }
    const orders=new Map(state.orders.map(row=>[row.id,row]));
    const customers=new Set(state.customers.map(row=>row.id));
    const templates=unique(state.couponTemplates,row=>terms(row)&&timestamp(row.at)&&typeof row.active==='boolean'&&Number.isInteger(row.validDays)&&row.validDays>=1&&row.validDays<=365);
    const coupons=unique(state.coupons,row=>terms(row)&&templates.has(row.templateId)&&customers.has(row.customerId)&&
      words(row,['code','orderId','voidedAt'])&&/^VIP-[A-Z0-9-]{3,42}$/.test(row.code)&&validDate(row.expires)&&timestamp(row.at)&&
      (!row.voidedAt||!row.orderId&&timestamp(row.voidedAt))&&(!row.orderId||orders.get(row.orderId)?.status==='paid'&&orders.get(row.orderId).coupon?.id===row.id));
    if (new Set(state.coupons.map(row=>row.code)).size!==coupons.size) fail('优惠券备份含重复券码。');
    for (const order of state.orders) {
      if (order.coupon===undefined) continue;
      const applied=order.coupon;
      const coupon=coupons.get(applied?.id);
      if (!coupon||order.status==='open'||coupon.customerId!==order.customerId||applied.code!==coupon.code||applied.name!==coupon.name||
        applied.discount!==coupon.amount||scopedSubtotal(state,order,coupon.scope)<coupon.minimum||
        (order.status==='paid'?coupon.orderId!==order.id:coupon.orderId===order.id)) fail('优惠券核销与订单备份不一致。');
    }
    unique(state.couponEvents,row=>coupons.has(row.couponId)&&Object.hasOwn(events,row.action)&&words(row,['orderId','note','by','actor'])&&timestamp(row.at)&&
      (['redeemed','reversed'].includes(row.action)?orders.get(row.orderId)?.coupon?.id===row.couponId:row.orderId===''));
  }
  const coupons={keys,scopes,statuses,events,status,eligible,lookup,normalize,paidAmount,applyToOrder,reverseOrder,handlers,forClerk,seed,validate};
  if (typeof module==='object'&&module.exports) module.exports=coupons;
  else globalThis.PetDeskCoupons=coupons;
})();
