(function () {
  'use strict';

  const keys=['boarding','petPhotos','facilities','facilityLogs'];
  const phases={before:'入住前',after:'离店时',daily:'日常状态'};
  const kinds={supply:'消耗品',cage:'寄养笼位',equipment:'仪器设备'};
  const statusLabels={ready:'可用',cleaning:'待消毒',service:'待维修',retired:'已停用'};
  const actions={usage:'日常消耗',accident:'意外损耗',restock:'补充入库',cycle:'使用计次',service:'维修 / 保养',clean:'消毒完成',boarding:'寄养占用'};
  const photoBytes=640000;
  const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
  const now=()=>new Date().toISOString();
  const day=(offset=0)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date(Date.now()+offset*86400000));
  const localDay=at=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date(at));
  function randomId() {
    const crypto=globalThis.crypto;
    if (typeof crypto.randomUUID==='function') return crypto.randomUUID();
    const bytes=crypto.getRandomValues(new Uint8Array(16));
    bytes[6]=(bytes[6]&15)|64;
    bytes[8]=(bytes[8]&63)|128;
    const hex=Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');
    return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
  }
  const id=prefix=>prefix+'-'+randomId();
  const clean=(value,max=500)=>typeof value==='string'?value.trim().slice(0,max):'';
  const required=(value,message,max)=>{
    const answer=clean(value,max);
    if (!answer) fail(message);
    return answer;
  };
  function integer(value,max=100000) {
    if (!/^\d+$/.test(String(value??''))||Number(value)>max) fail('请填写有效的整数。');
    return Number(value);
  }
  const recorded=(row,user)=>({...row,by:user.username,actor:user.name||user.username,at:now()});
  const card=(state,id)=>state.boarding.find(row=>row.id===id);
  const isBoarding=visit=>visit.serviceType==='寄养';
  const overlap=(visit,other)=>visit.start<other.end&&other.start<visit.end;
  const activeStay=(state,visitId)=>state.visits.find(visit=>visit.id===visitId&&visit.status==='checked');
  const occupying=(state,roomId)=>state.boarding.find(row=>row.roomId===roomId&&activeStay(state,row.id));
  const pictures=(state,visitId)=>state.petPhotos.filter(row=>row.visitId===visitId);
  const alerts=asset=>asset.kind==='supply'?asset.quantity<=asset.minimum:asset.status!=='ready'||dueForService(asset);
  const dueForService=asset=>(asset.serviceEvery>0&&asset.usesSinceService>=asset.serviceEvery)||Boolean(asset.nextService&&asset.nextService<=day());
  const find=(rows,id,message)=>{
    const row=rows.find(item=>item.id===id);
    if (!row) fail(message,404);
    return row;
  };
  const stay=(state,id)=>find(state.visits.filter(isBoarding),id,'寄养预约不存在。');
  const assetFor=(state,id)=>find(state.facilities,id,'设施或耗材不存在。');
  const planFor=(state,id)=>find(state.boarding,id,'请先填写寄养照护单。');
  const countNights=(start,end)=>Math.max(1,Math.ceil((Date.parse(end+'+08:00')-Date.parse(start+'+08:00'))/86400000));
  function checkRoom(state,visit,roomId,admitting=false) {
    const room=assetFor(state,roomId);
    if (room.kind!=='cage'||room.status==='retired') fail('请选择可使用的寄养笼位。',409);
    if (admitting&&(room.status!=='ready'||dueForService(room))) fail('这个笼位需要消毒或检修，请改选。',409);
    const blocked=state.boarding.some(row=>{
      if (row.id===visit.id||row.roomId!==roomId) return false;
      const other=state.visits.find(item=>item.id===row.id);
      return other&&['booked','checked'].includes(other.status)&&(overlap(visit,other)||(admitting&&other.status==='checked'));
    });
    if (blocked) fail('该笼位已有重叠预约或尚有宠物在住。',409);
    return room;
  }
  function roomAfterUse(room) {
    if (room.status==='ready') room.status='cleaning';
  }
  function useRoom(state,room,visit,usedSince,user) {
    const days=Math.max(1,Math.ceil((Date.now()-Date.parse(usedSince))/86400000));
    room.totalUses+=days;
    room.usesSinceService+=days;
    roomAfterUse(room);
    const entry=recorded({id:id('FL'),assetId:room.id,action:'boarding',quantity:days,balance:room.usesSinceService,note:'寄养占用 · '+visit.id,loss:0},user);
    state.facilityLogs.unshift(entry);
  }
  function savePlan(state,args,user) {
    const visit=stay(state,args.id);
    if (!['booked','checked'].includes(visit.status)) fail('该寄养预约已结束。',409);
    const old=card(state,visit.id);
    const room=old?.roomId===args.roomId?assetFor(state,args.roomId):checkRoom(state,visit,args.roomId,visit.status==='checked');
    const details={
      roomId:room.id,food:required(args.food,'请填写喂食安排。'),
      notes:clean(args.notes),contact:required(args.contact,'请填写紧急联系人及联系方式。',100),
      belongings:clean(args.belongings,240),intake:clean(args.intake),
      confirmed:args.confirmed===true
    };
    if (old&&visit.status==='checked'&&room.id!==old.roomId) {
      if (!old.admission) fail('请先补齐入住交接。',409);
      const reason=required(args.transferNote,'请填写换笼原因。',240);
      const previous=assetFor(state,old.roomId);
      useRoom(state,previous,visit,old.roomSince,user);
      old.transfers.unshift(recorded({from:previous.id,to:room.id,note:reason},user));
      old.roomSince=now();
    }
    if (old) Object.assign(old,{...details,confirmed:old.admission?old.confirmed:details.confirmed,updated:recorded({},user)});
    else state.boarding.unshift({id:visit.id,...details,admission:null,departure:null,roomSince:'',rounds:[],transfers:[],updated:recorded({},user)});
    return card(state,visit.id);
  }
  function addPhoto(state,args,user) {
    const pet=find(state.pets,args.petId,'宠物档案不存在。');
    const phase=args.phase;
    if (!Object.hasOwn(phases,phase)) fail('请选择照片类型。');
    const visit=args.visitId?stay(state,args.visitId):null;
    if (visit) {
      if (visit.petId!==pet.id) fail('照片中的宠物与寄养预约不匹配。',409);
      const profile=card(state,visit.id);
      if (!profile?.confirmed) fail('请先在照护单核对客户拍照确认。',409);
      const allowed=phase==='before'?['booked','checked'].includes(visit.status)&&!profile.admission:visit.status==='checked'&&profile.admission;
      if (!allowed) fail('当前寄养阶段无法添加该类照片。',409);
      if (phase==='after'&&pictures(state,visit.id).some(row=>row.phase==='before'&&row.sha256===args.sha256)) fail('这张照片已存为入住照片，请上传离店时拍摄的照片。',409);
    } else if (phase!=='daily') fail('入住和离店照片需要关联寄养预约。');
    const picture=recorded({id:id('PHOTO'),petId:pet.id,visitId:visit?.id||'',phase,
      petName:pet.name,species:pet.species,breed:pet.breed,customerId:pet.customerId||'',
      note:clean(args.note,300),sha256:args.sha256,size:args.size},user);
    if (!/^[a-f0-9]{64}$/.test(picture.sha256)||!Number.isInteger(picture.size)||picture.size<1||picture.size>photoBytes) fail('照片文件无效。');
    state.petPhotos.unshift(picture);
    return picture;
  }
  function admit(state,args,user) {
    const visit=stay(state,args.id);
    const booking=planFor(state,visit.id);
    if (!['booked','checked'].includes(visit.status)||booking.admission) fail('这笔预约已办理入住或已结束。',409);
    if (visit.status==='booked'&&visit.start.slice(0,10)>day()) fail('还未到计划入住日期。如需提前入住，请先改期。',409);
    checkRoom(state,visit,booking.roomId,true);
    if (!booking.confirmed||!booking.intake) fail('请记录入住时的状态，并确认已和客户核对照护及拍照事项。',409);
    const before=pictures(state,visit.id).find(row=>row.phase==='before');
    if (!before) fail('请先拍摄并归档入住前照片。',409);
    booking.admission=recorded({photoId:before.id,note:booking.intake},user);
    booking.roomSince=booking.admission.at;
    visit.status='checked';
    return booking;
  }
  function addRound(state,args,user) {
    const visit=stay(state,args.id);
    const booking=planFor(state,visit.id);
    if (visit.status!=='checked'||!booking.admission) fail('仅已入住的宠物可以登记巡检。',409);
    if (!['am','pm'].includes(args.shift)) fail('请选择早巡或晚巡。');
    const date=day();
    if (booking.rounds.some(row=>row.date===date&&row.shift===args.shift)) fail('此时段已登记。',409);
    const issue=clean(args.issue);
    if (args.alert===true&&!issue) fail('请填写异常表现和已采取措施。');
    if (args.cleaned!==true) fail('请先完成笼位清洁并勾选。');
    booking.rounds.unshift(recorded({id:id('ROUND'),date,shift:args.shift,
      food:required(args.food,'请记录进食和饮水。',160),activity:required(args.activity,'请记录排泄、活动与精神状态。',220),
      cleaned:true,issue,resolution:null},user));
    return booking;
  }
  function resolveRound(state,args,user) {
    const booking=planFor(state,args.id);
    const round=find(booking.rounds,args.roundId,'找不到此巡检记录。');
    if (!round.issue||round.resolution) fail('此巡检无需复核或已完成复核。',409);
    round.resolution=recorded({note:required(args.note,'请填写异常处理结果和客户沟通情况。')},user);
    return booking;
  }
  function checkout(state,args,user) {
    const visit=stay(state,args.id);
    const booking=planFor(state,visit.id);
    if (visit.status!=='checked'||!booking.admission) fail('请先完成入住交接。',409);
    const after=pictures(state,visit.id).find(row=>row.phase==='after'&&row.at>=booking.admission.at);
    if (!after) fail('请先拍摄并归档离店照片。',409);
    if (args.confirmed!==true) fail('请先与接宠人确认宠物状态和随身物品。');
    const note=required(args.note,'请填写离店时的状态和交接结果。',420);
    booking.departure=recorded({photoId:after.id,note},user);
    const observation=booking.admission.note+' → '+note;
    const record={id:id('REC'),petId:visit.petId,visitId:visit.id,type:'寄养',serviceDate:day(),observation,raw:observation,
      reviewer:booking.departure.actor,source:'manual',risk:booking.rounds.some(row=>row.issue&&!row.resolution),savedAt:booking.departure.at};
    state.records.unshift(record);
    visit.recordId=record.id;
    visit.completedAt=record.savedAt;
    visit.status='done';
    useRoom(state,assetFor(state,booking.roomId),visit,booking.roomSince,user);
    return visit;
  }
  function saveAsset(state,args,user) {
    const old=args.id?assetFor(state,args.id):null;
    if (!Object.hasOwn(kinds,args.kind)||old&&old.kind!==args.kind) fail('请选择正确的设施类别。');
    const name=required(args.name,'请填写设施或耗材名称。',70);
    const code=required(args.code,'请填写唯一的设施或耗材编号。',32).toUpperCase();
    if (state.facilities.some(row=>row.code===code&&row.id!==args.id)) fail('此编号已使用。',409);
    const supply=args.kind==='supply';
    if (supply&&old&&old.unit!==args.unit&&state.facilityLogs.some(row=>row.assetId===old.id)) fail('已有使用流水，不能更改此耗材的计量单位。',409);
    const costValue=String(args.unitCost||'0').trim();
    if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(costValue)) fail('参考成本请输入有效金额，最多两位小数。');
    const nextService=supply?'':clean(args.nextService,10);
    if (nextService&&!validDate(nextService)) fail('请选择有效的下次维护日期。');
    const retired=args.retired===true;
    if (retired&&state.boarding.some(row=>row.roomId===old?.id&&state.visits.some(visit=>visit.id===row.id&&['booked','checked'].includes(visit.status)))) {
      fail('仍有预约或在住宠物使用此笼位，请先改分配。',409);
    }
    const asset={...old,id:old?.id||id('FAC'),kind:args.kind,name,code,
      area:required(args.area,'请填写所在区域。',55),unit:supply?required(args.unit,'请填写库存单位。',12):args.kind==='cage'?'天':'次',
      quantity:old?.quantity??(supply?integer(args.quantity||0,1000000):0),minimum:supply?integer(args.minimum||0):0,
      serviceEvery:supply?0:integer(args.serviceEvery||0),nextService,cost:Math.round(Number(costValue)*100),
      totalUses:old?.totalUses||0,usesSinceService:old?.usesSinceService||0,
      status:retired?'retired':old?.status==='retired'?'service':old?.status||'ready',
      at:old?.at||now()};
    if (old) Object.assign(old,asset);
    else {
      state.facilities.unshift(asset);
      if (supply&&asset.quantity) state.facilityLogs.unshift(recorded({id:id('FL'),assetId:asset.id,action:'restock',quantity:asset.quantity,balance:asset.quantity,note:'期初库存',loss:0},user));
    }
    return asset;
  }
  function logAsset(state,args,user) {
    const asset=assetFor(state,args.id);
    const action=args.action;
    if (asset.status==='retired') fail('此设施或耗材已停用。',409);
    const allowed=asset.kind==='supply'?['usage','accident','restock']:asset.kind==='cage'?['accident','service','clean']:['cycle','accident','service'];
    if (!allowed.includes(action)) fail('当前设施不支持该变动。');
    const note=required(args.note,'请填写用途、损耗原因或处理结果。');
    const quantity=['service','clean'].includes(action)?0:asset.kind!=='supply'&&action==='accident'?1:integer(args.quantity,1000000);
    if (!quantity&&!['service','clean'].includes(action)) fail('数量必须大于零。');
    const nextService=clean(args.nextService,10);
    if (nextService&&!validDate(nextService)) fail('请选择有效的下次维护日期。');
    if (asset.kind==='supply') {
      const next=asset.quantity+(action==='restock'?quantity:-quantity);
      if (next<0||next>1000000) fail('此次变动会超出允许的库存数量。',409);
      asset.quantity=next;
    } else if (action==='cycle') {
      if (asset.status!=='ready'||dueForService(asset)) fail('该仪器需要保养或维修，请先处理。',409);
      asset.totalUses+=quantity;
      asset.usesSinceService+=quantity;
    } else if (action==='accident') {
      asset.status='service';
    } else {
      if (asset.kind==='cage'&&occupying(state,asset.id)) fail('笼位仍有宠物在住，请先转移再处理。',409);
      if (action==='clean'&&asset.status==='service') fail('此笼位需要维修，请先登记维修完成。',409);
      if (action==='service') {
        asset.usesSinceService=0;
        asset.nextService=nextService;
      }
      asset.status=asset.kind==='cage'&&action==='service'?'cleaning':'ready';
    }
    const balance=asset.kind==='supply'?asset.quantity:asset.usesSinceService;
    const loss=action==='accident'?quantity*asset.cost:0;
    const row=recorded({id:id('FL'),assetId:asset.id,name:asset.name,action,quantity,balance,note,loss},user);
    state.facilityLogs.unshift(row);
    return row;
  }
  const handlers={
    'boarding.plan':savePlan,'boarding.admit':admit,'boarding.round':addRound,'boarding.resolve':resolveRound,
    'boarding.checkout':checkout,'photo.add':addPhoto,'facility.save':saveAsset,'facility.log':logAsset
  };
  const managerOnly=new Set(['boarding.resolve','facility.save']);
  const restrictedLog=args=>['restock','service'].includes(args.action);
  function forClerk(state,user) {
    const facilities=state.facilities.map(({cost,...entry})=>entry);
    const facilityLogs=state.facilityLogs.filter(row=>row.by===user.username).map(({loss,...entry})=>entry);
    return {facilities,facilityLogs};
  }
  function usageToday(state,date=day()) {
    const rows=state.facilityLogs.filter(row=>['usage','accident'].includes(row.action)&&localDay(row.at)===date);
    return state.facilities.map(asset=>{
      const events=rows.filter(row=>row.assetId===asset.id);
      return {asset,used:events.filter(row=>row.action==='usage').reduce((n,row)=>n+row.quantity,0),
        lost:events.filter(row=>row.action==='accident').reduce((n,row)=>n+row.quantity,0),amount:events.reduce((n,row)=>n+(row.loss||0),0)};
    }).filter(row=>row.used||row.lost);
  }

  function seed(state) {
    const at=(offset,time='09:00')=>new Date(day(offset)+'T'+time+':00+08:00').toISOString();
    const staffer=(offset,time,actor='小林')=>({at:at(offset,time),actor,by:actor==='小林'?'xiaolin':'xiaozhou'});
    for (const [code,name,tier,petName,species,breed,note] of [
      ['NAIGAI','林女士','VIP','奶盖','犬','贵宾犬','出差寄养，按自带粮分装喂食'],
      ['NUOMI','刘先生','VIP','糯米','猫','英国短毛猫','使用自带小毯，先适应环境'],
      ['YUANBAO','周女士','会员','元宝','犬','柯基','接宠前可能委托家人交接'],
      ['TAOTAO','张先生','VIP','桃桃','猫','布偶猫','多日旅行，偏好猫区安静笼位']
    ]) {
      state.customers.push({id:'C-'+code,name,phone:'',tier,note:'演示档案｜'+note,at:at(-12)});
      state.pets.push({id:'PET-'+code,name:petName,species,breed,customerId:'C-'+code,createdAt:at(-12)});
    }
    const facilities=[
      ['PAD','吸水尿垫 L','supply','寄养备品柜','片',372,120,130],
      ['GLOVE','一次性丁腈手套','supply','洗护区','双',428,160,110],
      ['BAG','拾便袋','supply','寄养备品柜','个',688,200,35],
      ['TOWEL','一次性护理巾','supply','洗护区','张',164,80,195],
      ['CLEANER','宠物环境清洁剂','supply','清洁间','瓶',32,36,4200],
      ['LITTER','豆腐猫砂 2.5kg','supply','猫区库房','包',68,24,2200],
      ['FILTER','烘干机滤棉','supply','设备柜','片',17,18,450],
      ['A01','犬区 A01','cage','犬区','天',0,0,68000,'ready',42,12,60],
      ['A02','犬区 A02','cage','犬区','天',0,0,68000,'ready',31,7,60],
      ['A03','犬区 A03','cage','犬区','天',0,0,74000,'service',55,55,60],
      ['B01','猫区 B01','cage','猫区','天',0,0,61000,'ready',39,8,60],
      ['B02','猫区 B02','cage','猫区','天',0,0,61000,'cleaning',23,12,60],
      ['B03','猫区 B03','cage','猫区','天',0,0,61000,'ready',19,4,60],
      ['DRY01','恒温烘干箱','equipment','洗护区','次',0,0,380000,'ready',438,100,100,-1],
      ['BLOW01','双马达吹水机','equipment','洗护区','次',0,0,136000,'ready',276,36,100,14],
      ['STER01','工具消毒柜','equipment','消毒间','次',0,0,185000,'ready',188,18,80,21],
      ['SCALE01','宠物电子秤','equipment','前台','次',0,0,58000,'ready',94,24,200,40]
    ];
    for (const [code,name,kind,area,unit,quantity,minimum,cost,status='ready',totalUses=0,usesSinceService=0,serviceEvery=0,due] of facilities) {
      state.facilities.push({id:'FAC-'+code,code,name,kind,area,unit,quantity,minimum,cost,status,totalUses,usesSinceService,
        serviceEvery,nextService:due===undefined?'':day(due),at:at(-30)});
    }
    function log(code,seq,action,quantity,balance,note,offset,time,actor) {
      const asset=state.facilities.find(row=>row.id==='FAC-'+code);
      state.facilityLogs.push({id:'FL-DEMO-'+seq,assetId:asset.id,action,quantity,balance,note,loss:action==='accident'?quantity*asset.cost:0,
        ...staffer(offset,time,actor)});
    }
    const daily=[
      ['PAD',18,2,'早班更换犬区和猫区尿垫','备柜取用时包装撕裂'],
      ['GLOVE',24,0,'早班洗护与消毒领用',''],
      ['BAG',16,0,'晨间遛犬和排泄清理',''],
      ['TOWEL',14,2,'上午洗护护理领用','护理台泼水导致护理巾受潮'],
      ['CLEANER',3,1,'猫区和洗护工位交接消毒','搬运时一瓶跌落泄漏'],
      ['LITTER',4,0,'替换猫区矿砂盆中用过的猫砂',''],
      ['FILTER',2,0,'更换两台烘干设备滤棉','']
    ];
    for (const [code,used,lost,note,reason] of daily) {
      const asset=state.facilities.find(row=>row.id==='FAC-'+code);
      log(code,code+'-A','restock',asset.quantity+used+lost+32,asset.quantity+used+lost+32,'月初到货并清点',-10,'10:00','小周');
      log(code,code+'-B','usage',32,asset.quantity+used+lost,'前一班次汇总领用',-1,'17:10','小周');
      log(code,code+'-C','usage',used,asset.quantity+lost,note,0,'10:05');
      if (lost) log(code,code+'-D','accident',lost,asset.quantity,reason,0,'10:40','小周');
    }
    log('DRY01','DRY01-A','cycle',8,100,'洗护组完成八次烘干',0,'11:10');
    log('A03','A03-A','accident',1,55,'门栓松动，已隔离停用并登记检修',-1,'15:40','小周');
    log('B02','B02-A','boarding',2,12,'前一笔寄养已离店，等待周转消毒',0,'09:00');
    log('BLOW01','BLOW01-A','service',0,0,'清理滤网并检查温控',-8,'12:40','小周');
    state.facilityLogs.sort((a,b)=>b.at.localeCompare(a.at));
    function addStay(code,roomId,start,end,status) {
      const first=day(start)+'T10:00', last=day(end)+'T10:00';
      const visit={id:'APT-DEMO-'+code,petId:'PET-'+code,customerId:'C-'+code,serviceId:'V-BOARD',serviceName:'标准寄养',serviceType:'寄养',
        price:12000*countNights(first,last),boardingRate:12000,staffId:'S-ZHOU',start:first,end:last,status,note:'演示寄养预约',recordId:'',at:at(start-2)};
      state.visits.push(visit);
      const profile={id:visit.id,roomId:'FAC-'+roomId,food:'照主人分装用量早晚各一次，按日确认饮水',
        notes:'已核对饮食与过敏说明；避开陌生宠物混笼。',contact:'客户本人（演示）',belongings:'主粮分装、牵引绳或布毯',
        intake:'交接时精神状态平稳；核对体表、步态和随身物品。',confirmed:true,admission:null,departure:null,roomSince:'',
        rounds:[],transfers:[],updated:staffer(start-1,'15:00')};
      state.boarding.push(profile);
      return {visit,profile};
    }
    function demoPhoto(visit,photoId,phase,shift,note) {
      const pet=state.pets.find(row=>row.id===visit.petId);
      const evidence={id:photoId,petId:pet.id,visitId:visit.id,phase,petName:pet.name,species:pet.species,breed:pet.breed,customerId:pet.customerId,
        note,demo:true,...staffer(shift,'10:00')};
      state.petPhotos.unshift(evidence);
      return evidence;
    }
    const closed=addStay('NAIGAI','A01',-5,-2,'done');
    const intake=demoPhoto(closed.visit,'PHOTO-DEMO-IN','before',-5,'体表与步态交接存档，已核对随身物品。');
    const finish=demoPhoto(closed.visit,'PHOTO-DEMO-OUT','after',-2,'离店时精神与步态平稳，随身物品已清点交回。');
    closed.profile.admission={photoId:intake.id,note:intake.note,...staffer(-5,'10:02')};
    closed.profile.roomSince=closed.profile.admission.at;
    closed.profile.departure={photoId:finish.id,note:finish.note,...staffer(-2,'10:05')};
    closed.profile.rounds.push(
      {id:'ROUND-DEMO-DOG-PM',date:day(-3),shift:'pm',food:'按分装喂完一份，饮水正常。',activity:'晚间短时活动，排泄和步态平稳。',cleaned:true,
        issue:'',resolution:null,...staffer(-3,'18:30','小周')},
      {id:'ROUND-DEMO-DOG-AM',date:day(-3),shift:'am',food:'按安排进食，已补充清水。',activity:'排泄正常，日常活动平稳。',cleaned:true,
        issue:'',resolution:null,...staffer(-3,'09:30')});
    closed.visit.recordId='REC-DEMO-NAIGAI';
    closed.visit.completedAt=closed.profile.departure.at;
    state.records.push({id:closed.visit.recordId,visitId:closed.visit.id,petId:closed.visit.petId,type:'寄养',serviceDate:day(-2),
      observation:finish.note,raw:intake.note+' '+finish.note,reviewer:'小林',source:'manual',risk:false,savedAt:closed.visit.completedAt});
    const active=addStay('NUOMI','B01',-1,2,'checked');
    const arrival=demoPhoto(active.visit,'PHOTO-DEMO-CAT','before',-1,'缓慢适应独立猫区，核对自带绒毯。');
    active.profile.admission={photoId:arrival.id,note:arrival.note,...staffer(-1,'10:03')};
    active.profile.roomSince=active.profile.admission.at;
    active.profile.rounds.push(
      {id:'ROUND-DEMO-CAT-AM',date:day(),shift:'am',food:'进食约半份，饮水正常。',activity:'能正常活动；暂躲在绒毯后。',cleaned:true,
        issue:'食量较昨晚少，已记录并请店长复核。',resolution:null,...staffer(0,'09:20')},
      {id:'ROUND-DEMO-CAT-PM',date:day(-1),shift:'pm',food:'进食、饮水正常。',activity:'已使用猫砂盆，精神平稳。',cleaned:true,
        issue:'',resolution:null,...staffer(-1,'18:20','小周')});
    addStay('YUANBAO','A02',1,3,'booked');
    addStay('TAOTAO','B03',2,5,'booked');
  }
  const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().startsWith(value);
  const words=(row,fields)=>fields.every(field=>typeof row[field]==='string'&&row[field].length<=1000);
  const natural=(value,max=1000000000000)=>Number.isSafeInteger(value)&&value>=0&&value<=max;
  const timestamp=value=>typeof value==='string'&&Number.isFinite(Date.parse(value));
  const noted=row=>row&&words(row,['by','actor','note'])&&timestamp(row.at);
  const validId=value=>typeof value==='string'&&/^[-\w]{1,100}$/.test(value);
  function validate(state) {
    function unique(rows,check) {
      if (!Array.isArray(rows)||rows.length>5000) fail('寄养或设施备份数据不完整。');
      const result=new Map();
      for (const row of rows) {
        if (!row||!validId(row.id)||result.has(row.id)||!check(row)) fail('寄养或设施备份含无效记录。');
        result.set(row.id,row);
      }
      return result;
    }
    const petIds=new Set(state.pets.map(row=>row.id));
    const visits=new Map(state.visits.map(row=>[row.id,row]));
    const facilities=unique(state.facilities,row=>words(row,['name','code','area','unit','nextService'])&&Object.hasOwn(kinds,row.kind)&&Object.hasOwn(statusLabels,row.status)&&timestamp(row.at)&&(!row.nextService||validDate(row.nextService))&&['quantity','minimum','serviceEvery','cost','totalUses','usesSinceService'].every(key=>natural(row[key])));
    if (new Set(state.facilities.map(row=>row.code)).size!==facilities.size) fail('设施编号重复。');
    const photos=unique(state.petPhotos,row=>{
      const visit=visits.get(row.visitId);
      const linked=row.visitId?visit&&isBoarding(visit)&&visit.petId===row.petId:row.phase==='daily';
      return linked&&petIds.has(row.petId)&&Object.hasOwn(phases,row.phase)&&noted(row)&&words(row,['petName','species','breed','customerId'])&&
        (row.demo===true?(row.phase==='before'?['PHOTO-DEMO-IN','PHOTO-DEMO-CAT'].includes(row.id):row.phase==='after'&&row.id==='PHOTO-DEMO-OUT'):/^[a-f0-9]{64}$/.test(row.sha256)&&natural(row.size,photoBytes)&&row.size>0);
    });
    unique(state.boarding,row=>{
      const visit=visits.get(row.id);
      const evidence=(data,phase)=>!data||(noted(data)&&photos.get(data.photoId)?.visitId===row.id&&photos.get(data.photoId).phase===phase);
      if (!visit||!isBoarding(visit)||facilities.get(row.roomId)?.kind!=='cage'||!words(row,['food','notes','contact','belongings','intake','roomSince'])||typeof row.confirmed!=='boolean'||
        !row.updated||!words(row.updated,['actor','by'])||!timestamp(row.updated.at)||!evidence(row.admission,'before')||!evidence(row.departure,'after')||
        (row.admission&&!timestamp(row.roomSince))||(row.departure&&(!row.admission||visit.status!=='done'))) return false;
      unique(row.rounds,round=>validDate(round.date)&&['am','pm'].includes(round.shift)&&timestamp(round.at)&&words(round,['by','actor','food','activity','issue'])&&round.cleaned===true&&(!round.resolution||noted(round.resolution)));
      return Array.isArray(row.transfers)&&row.transfers.every(transfer=>noted(transfer)&&facilities.get(transfer.from)?.kind==='cage'&&facilities.get(transfer.to)?.kind==='cage');
    });
    unique(state.facilityLogs,row=>facilities.has(row.assetId)&&noted(row)&&Object.hasOwn(actions,row.action)&&
      ['quantity','balance'].every(key=>natural(row[key]))&&natural(row.loss,Number.MAX_SAFE_INTEGER));
    const open=state.boarding.filter(row=>['booked','checked'].includes(visits.get(row.id).status));
    for (let i=0;i<open.length;i++) {
      const a=visits.get(open[i].id);
      if (open.slice(i+1).some(row=>{
        const b=visits.get(row.id);
        return row.roomId===open[i].roomId&&(overlap(a,b)||a.status==='checked'&&b.status==='checked');
      })) fail('寄养备份含重叠笼位安排。',409);
    }
  }

  const care={keys,phases,kinds,statusLabels,actions,photoBytes,handlers,managerOnly,restrictedLog,forClerk,seed,validate,isBoarding,
    card,pictures,checkRoom,occupying,localDay,day,alerts,dueForService,countNights,usageToday,randomId};
  if (typeof module==='object'&&module.exports) module.exports=care;
  else globalThis.PetDeskCare=care;
})();
