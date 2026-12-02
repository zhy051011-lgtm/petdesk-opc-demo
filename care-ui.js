(function () {
  'use strict';
  const care=globalThis.PetDeskCare;
  const store=globalThis.PetDeskStore;
  const steps={booked:'待入住',checked:'在住',done:'已离店',cancelled:'已取消'};
  const shifts={am:'早巡',pm:'晚巡'};
  const demoDog='./boarding-demo-dog.png';
  const demoCat='./boarding-demo-cat.png';

  function create(ctx) {
    const {state,user,offline,escape:e,button,badge,head,section,empty,field,link,showDialog,run,notify,render,request,operation,close,briefTime,goToPet}=ctx;
    const canManage=()=>user().role!=='clerk';
    let selected='',stayFilter='all',facilityFilter='all',useDate=care.day();
    const pet=id=>state().pets.find(row=>row.id===id);
    const asset=id=>state().facilities.find(row=>row.id===id);
    const customer=id=>state().customers.find(row=>row.id===id);
    const moment=value=>String(value).replace('T',' ').slice(0,16);
    const buttonFor=(label,action,id='',kind='',look='outline')=>button(label,'care-'+action,{
      look,extra:'data-id="'+e(id)+'" data-kind="'+e(kind)+'"'
    });
    const actions=(...items)=>'<div class="actions">'+items.filter(Boolean).join('')+'</div>';
    const group=(...items)=>'<div class="form-grid">'+items.join('')+'</div>';
    const note=(label,name,value='',required=false)=>field(label,name,value,{multiline:true,full:true,required,max:500});
    const toggle=(label,name,value=false)=>'<label class="tick"><input type="checkbox" name="'+e(name)+'" '+(value?'checked':'')+'>'+e(label)+'</label>';
    const selection=(label,name,choices,value='')=>'<label class="field">'+e(label)+'<select name="'+e(name)+'" required><option value="">请选择</option>'+
      choices.map(([key,label])=>'<option value="'+e(key)+'" '+(key===value?'selected':'')+'>'+e(label)+'</option>').join('')+'</select></label>';
    const number=(label,name,value,min=0,max=100000)=>'<label class="field">'+e(label)+'<input name="'+e(name)+'" type="number" inputmode="numeric" min="'+min+'" max="'+max+'" value="'+e(value)+'" required></label>';
    const table=(titles,rows,placeholder)=>rows.length?'<div class="store-table-wrap"><table class="store-table"><thead><tr>'+titles.map(text=>'<th scope="col">'+e(text)+'</th>').join('')+
      '</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':empty(placeholder);
    const card=(glyph,title,subtitle,content)=>'<section class="card">'+head(glyph,title,subtitle)+content+'</section>';
    const stat=(label,value,detail)=>'<div class="card care-stat"><span>'+e(label)+'</span><strong>'+e(value)+'</strong><small>'+e(detail)+'</small></div>';
    const detail=(title,meta)=>'<strong>'+e(title)+'</strong><small>'+e(meta)+'</small>';
    const allowedStatus=visit=>['booked','checked'].includes(visit.status);

    function photoCard(photo) {
      const image=photo.demo?(photo.id==='PHOTO-DEMO-CAT'?demoCat:demoDog):'/api/photos/'+encodeURIComponent(photo.id);
      const caption=care.phases[photo.phase]+' · '+photo.petName;
      const pair=photo.demo&&photo.id!=='PHOTO-DEMO-CAT'?' care-pair '+(photo.phase==='after'?'care-pair-right':'care-pair-left'):'';
      const picture='<img src="'+e(image)+'" alt="'+e(caption)+'" loading="lazy">';
      const thumbnail=photo.demo?'<div class="care-photo-image'+pair+'">'+(pair?'<span class="care-crop">'+picture+'</span>':picture)+'</div>':
        '<a class="care-photo-image" href="'+e(image)+'" target="_blank" rel="noopener" aria-label="'+e('打开原照片 · '+caption)+'">'+picture+'</a>';
      return '<figure class="care-photo">'+thumbnail+'<figcaption><strong>'+e(caption)+'</strong>'+
        (photo.demo?badge('AI 演示图','gray'):'')+
        '<small>'+e(photo.id+' · '+photo.species+(photo.breed?' · '+photo.breed:''))+'</small><small>'+e(briefTime(photo.at)+' · '+photo.actor)+'</small>'+
        (photo.note?'<p>'+e(photo.note)+'</p>':'')+'</figcaption></figure>';
    }
    function photoGrid(photos) {return '<div class="care-photo-grid">'+photos.map(photoCard).join('')+'</div>';}
    function petArchive(pet) {
      const photos=state().petPhotos.filter(photo=>photo.petId===pet.id);
      const boardingPhotos=photos.filter(photo=>photo.visitId).length;
      const tools=offline?'<p class="hint">使用服务版可由手机拍照或上传图片。</p>':actions(buttonFor('拍照存档','pet-photo',pet.id,'daily','primary'));
      return card('file','状态照片',e(photos.length+' 张 · 寄养交接 '+boardingPhotos+' 张'),tools+
        (photos.length?photoGrid(photos):empty('该宠物还没有照片留档。')));
    }
    function selectStay(id) {
      selected=id;
      stayFilter='all';
      if (location.hash==='#boarding') render();
      else location.hash='boarding';
    }
    function stepStrip(visit,profile,photos) {
      const required=[
        ['照护单',Boolean(profile),'笼位、饮食、联系及授权'],
        ['入住',Boolean(profile?.admission),photos.some(p=>p.phase==='before')?'入住前照片已归档':'拍摄入住前状态'],
        ['照护巡检',Boolean(profile?.rounds.length),'早晚两轮，异常单独复核'],
        ['离店',Boolean(profile?.departure),photos.some(p=>p.phase==='after')?'离店照片已归档':'拍摄并确认交接']
      ];
      return '<ol class="care-steps">'+required.map(([label,done,more])=>'<li class="'+(done?'care-step-done':'')+'"><strong>'+e(label)+'</strong><small>'+e(more)+'</small></li>').join('')+'</ol>';
    }
    function stayDetails(visit) {
      if (!visit) return empty('选择一笔寄养预约查看照护和交接档案。');
      const st=state();
      const p=pet(visit.petId);
      const c=customer(visit.customerId);
      const profile=care.card(st,visit.id);
      const room=asset(profile?.roomId);
      const order={before:0,after:1,daily:2};
      const photos=care.pictures(st,visit.id).sort((a,b)=>order[a.phase]-order[b.phase]||b.at.localeCompare(a.at));
      const boarded=visit.status==='checked'&&profile?.admission;
      const unfinished=allowedStatus(visit);
      const rounds=profile?.rounds||[];
      const before=photos.some(row=>row.phase==='before');
      const after=photos.some(row=>row.phase==='after');
      const photoOptions=actions(
        !offline&&unfinished&&profile?.confirmed&&!profile.admission&&buttonFor(before?'补充入住前照片':'拍入住前照片','photo',visit.id,'before',before?'outline':'primary'),
        !offline&&boarded&&buttonFor(after?'补充离店照片':'拍离店照片','photo',visit.id,'after',after?'outline':'primary'),
        !offline&&boarded&&buttonFor('存档在店状态','photo',visit.id,'daily')
      );
      const checkoutOrder=st.orders.find(order=>order.visitId===visit.id&&order.status!=='refunded');
      return '<div class="store-stack">'+card('paw',e(p?.name||'宠物')+' '+badge(steps[visit.status],visit.status==='checked'?'amber':''),e([p?.breed,c?.name,c?.tier].filter(Boolean).join(' · ')),
        '<p class="care-booking-meta">'+e(moment(visit.start)+' 至 '+moment(visit.end))+' · '+e(room?.name||'未分配笼位')+' · '+e(store.money(visit.price))+'</p>'+
        stepStrip(visit,profile,photos)+actions(
          unfinished&&buttonFor(profile?'编辑照护单':'录入照护单','plan',visit.id,'',profile?'outline':'primary'),
          unfinished&&!profile?.admission&&profile&&before&&buttonFor('确认入住','admit',visit.id,'','primary'),
          boarded&&buttonFor('登记早晚巡检','round',visit.id,'','primary'),
          boarded&&after&&buttonFor('完成离店交接','checkout',visit.id,'','primary'),
          checkoutOrder&&button('查看结算单','store-view-order',{extra:'data-id="'+e(visit.id)+'"'}),
          visit.status==='done'&&!checkoutOrder&&!visit.hasOrder&&button('创建结算单','store-checkout',{look:'primary',extra:'data-id="'+e(visit.id)+'"'}),
          buttonFor('打开宠物档案','archive',visit.petId))+
        (profile?'<dl class="care-facts">'+[
          ['喂食安排',profile.food],['健康与行为注意',profile.notes],['紧急联系',profile.contact],['随身物品',profile.belongings],
          ['入住交接',profile.admission?profile.admission.note+' · '+profile.admission.actor:profile.intake],
          ['离店交接',profile.departure?profile.departure.note+' · '+profile.departure.actor:'']
        ].filter(([,value])=>value).map(([label,value])=>'<div><dt>'+e(label)+'</dt><dd>'+e(value)+'</dd></div>').join('')+'</dl>':'')+
        (profile?.transfers.length?'<details><summary>换笼记录</summary>'+profile.transfers.map(row=>'<p>'+e(briefTime(row.at)+' · '+(asset(row.from)?.name||row.from)+' → '+(asset(row.to)?.name||row.to)+' · '+row.actor+' · '+row.note)+'</p>').join('')+'</details>':'')
      )+card('file','入住与离店照片',e(photos.length+' 张留档'),photoOptions+
        (offline&&unfinished?'<p class="hint">演示照片可查看，实时拍摄请在服务版操作。</p>':
          unfinished&&!profile?.confirmed?'<p class="hint">先在照护单完成客户确认，再拍入住照片。</p>':'')+
        (photos.length?photoGrid(photos):empty('入住前和离店时各留一张照片，也可补充局部和在店状态。'))
      )+card('check','在店照护巡检',e(rounds.length+' 条记录'),rounds.length?rounds.map(row=>
        '<article class="care-round list-item"><h3>'+e(row.date+' · '+shifts[row.shift])+' '+(row.issue?badge(row.resolution?'异常已复核':'异常待复核',row.resolution?'gray':'amber'):badge('正常'))+
        '</h3><p>'+e(row.actor+' · '+briefTime(row.at))+'</p><p>'+e('吃喝：'+row.food+' ｜ 排泄、活动与精神：'+row.activity+' ｜ 已清洁')+'</p>'+
        (row.issue?'<p>'+e('异常：'+row.issue)+'</p>':'')+
        (row.resolution?'<p>'+e('复核：'+row.resolution.note+' · '+row.resolution.actor+' · '+briefTime(row.resolution.at))+'</p>':'')+
        (canManage()&&row.issue&&!row.resolution?buttonFor('复核异常','resolve',visit.id,row.id):'')+'</article>'
      ).join(''):empty('入住后可按早晚两班登记吃喝、活动、排泄、清洁和异常。'))+'</div>';
    }
    function boarding() {
      const st=state();
      const stays=st.visits.filter(care.isBoarding);
      const visible=stays.filter(row=>stayFilter==='all'||row.status===stayFilter);
      const ordered=visible.slice().sort((a,b)=>{
        const sort={checked:0,booked:1,done:2,cancelled:3};
        return sort[a.status]-sort[b.status]||a.start.localeCompare(b.start);
      });
      const active=stays.filter(row=>row.status==='checked');
      const rooms=st.facilities.filter(row=>row.kind==='cage'&&row.status==='ready'&&!care.alerts(row)&&!care.occupying(st,row.id));
      const incidents=st.boarding.reduce((n,row)=>n+row.rounds.filter(round=>round.issue&&!round.resolution).length,0);
      const selection=ordered.find(row=>row.id===selected)||ordered[0];
      return section('寄养 SOP','入住交接、在店巡检和离店照片归到同一笔预约。',button('新建寄养预约','store-boarding-visit',{look:'primary',glyph:'plus'}))+
        '<div class="store-stats care-stats">'+stat('在住宠物',active.length+' 只','已到店寄养')+
        stat('待入住',stays.filter(row=>row.status==='booked').length+' 单','已创建寄养预约')+
        stat('当前空闲笼位',rooms.length+' 个','可接待，预约时校验时段')+
        stat('异常待复核',incidents+' 条','早晚巡检记录')+'</div>'+
        '<div class="care-board"><section class="card care-list">'+head('clock','寄养预约','')+
        actions(...[['all','全部'],['checked','在住'],['booked','待入住'],['done','已离店'],['cancelled','已取消']].map(([id,label])=>buttonFor(label,'filter-stay',id,'',stayFilter===id?'primary':'outline')))+
        (ordered.length?'<div class="care-stay-list">'+ordered.map(visit=>{
          const p=pet(visit.petId),c=customer(visit.customerId);
          const room=asset(care.card(st,visit.id)?.roomId);
          return '<button type="button" class="care-stay" data-action="care-stay" data-id="'+e(visit.id)+'" aria-pressed="'+(selection?.id===visit.id)+'">'+
            '<span><strong>'+e(p?.name||'宠物')+'</strong><small>'+e([c?.tier,room?.name||'未分配',moment(visit.start)].filter(Boolean).join(' · '))+'</small></span>'+
            badge(steps[visit.status],visit.status==='checked'?'amber':'gray')+'</button>';
        }).join('')+'</div>':empty('在「预约与工单」选择寄养服务，即可在这里办理。'))+'</section>'+stayDetails(selection)+'</div>';
    }
    function condition(row) {
      if (row.kind==='supply') return row.quantity<=row.minimum?badge('待补货','amber'):badge('库存充足');
      const occupied=row.kind==='cage'&&care.occupying(state(),row.id);
      if (occupied) return badge(row.status==='service'?'在住 · 待维修':'在住',row.status==='service'?'amber':'');
      if (row.status!=='ready') return badge(care.statusLabels[row.status],'amber');
      return care.dueForService(row)?badge('保养到期','amber'):badge('可用');
    }
    function facilities() {
      const st=state();
      const entries=st.facilities.filter(row=>facilityFilter==='all'||row.kind===facilityFilter);
      const previous=st.facilityLogs.filter(row=>care.localDay(row.at)===useDate&&(facilityFilter==='all'||asset(row.assetId)?.kind===facilityFilter));
      const current=care.usageToday(st,useDate).filter(row=>facilityFilter==='all'||row.asset.kind===facilityFilter);
      const supplyTotal=st.facilities.filter(row=>row.kind==='supply'&&row.status!=='retired').length;
      const loss=current.reduce((sum,row)=>sum+row.amount,0);
      const flagged=st.facilities.filter(row=>row.status!=='retired'&&care.alerts(row)).length;
      const usageTitles=['设施 / 耗材','日常领用','意外损耗',...(canManage()?['意外损耗估值']:[])];
      return section('设施与耗材','跟踪店内领用、意外损耗、笼位周转和仪器保养。',canManage()?buttonFor('新增设施或耗材','add-asset','','','primary'):'')+
        '<div class="store-stats care-stats">'+stat('耗材目录',supplyTotal+' 种','按不同计量单位登记')+
        stat('寄养笼位',st.facilities.filter(row=>row.kind==='cage'&&row.status!=='retired').length+' 个','同步寄养入住和周转')+
        stat('仪器设备',st.facilities.filter(row=>row.kind==='equipment'&&row.status!=='retired').length+' 台','按周期与日期提醒保养')+
        stat('需要处理',flagged+' 项','补货、消毒、维修或保养')+'</div>'+
        '<div class="store-stack">'+card('box','设施和耗材清单','',
          actions(...[['all','全部'],...Object.entries(care.kinds)].map(([id,label])=>buttonFor(label,'filter-facility',id,'',facilityFilter===id?'primary':'outline')))+
          table(['设施 / 耗材','位置','余量或累计使用','维护要求','状态','操作'],entries.map(row=>[
            detail(row.name,row.code+' · '+care.kinds[row.kind]),e(row.area),
            row.kind==='supply'?detail(row.quantity+' '+row.unit,'预警值 '+row.minimum+' '+row.unit):detail(row.totalUses+' '+row.unit,'保养后 '+row.usesSinceService+' '+row.unit),
            e(row.kind==='supply'?'按库存预警':[(row.serviceEvery?row.serviceEvery+' '+row.unit+' 一检':''),row.nextService].filter(Boolean).join(' / ')||'按需保养'),
            condition(row),actions(row.status!=='retired'&&buttonFor('登记变动','log-asset',row.id),canManage()&&buttonFor('编辑','edit-asset',row.id))]),'暂无设施或耗材，请由店长或老板建立档案。')
        )+card('chart','按日查看用量与损耗',canManage()?'损耗估值按登记时的参考成本计算':'显示本人登记，无成本金额',
          '<div class="care-date"><label class="field">统计日期<input id="care-use-date" type="date" value="'+e(useDate)+'"></label>'+
          (canManage()?'<span>意外损耗估值 <strong>'+e(store.money(loss))+'</strong></span>':'')+'</div>'+
          table(usageTitles,current.map(row=>[e(row.asset.name),e(row.used+' '+row.asset.unit),e(row.asset.kind==='supply'?row.lost+' '+row.asset.unit:row.lost+' 起'),...(canManage()?[e(store.money(row.amount))]:[])]),'所选日期暂无耗材领用或意外损耗。'))+
          card('note','操作流水',e(previous.length+' 笔 · '+useDate),
            table(['设施 / 耗材','变动','登记人','时间','用途或原因'],previous.map(row=>[
              e(asset(row.assetId)?.name||row.assetId),e(care.actions[row.action]+(row.quantity?' '+row.quantity:'')),e(row.actor),e(briefTime(row.at)),e(row.note)
            ]),'没有与当前筛选条件匹配的记录。'))+'</div>';
    }

    function editor(title,summary,fields,submit,done) {
      const form=showDialog(title,summary?'<p class="hint">'+e(summary)+'</p>':'',fields);
      form.onsubmit=event=>{
        event.preventDefault();
        run(event.submitter,async()=>{
          const values=Object.fromEntries(new FormData(form));
          for (const input of form.querySelectorAll('input[type="checkbox"]')) values[input.name]=input.checked;
          await submit(values);
          close();
          render();
          notify(done);
        },form);
      };
      return form;
    }
    const save=(title,summary,fields,action,id,done,extra={})=>editor(title,summary,fields,values=>operation(action,{...values,id,...extra}),done);
    function openPlan(visit) {
      const st=state(),profile=care.card(st,visit.id);
      const rooms=st.facilities.filter(row=>row.kind==='cage'&&row.status!=='retired').map(row=>[
        row.id,row.name+' · '+(care.occupying(st,row.id)?.id===visit.id?'当前笼位':care.occupying(st,row.id)?'在住':care.statusLabels[row.status])
      ]);
      save('寄养照护单',pet(visit.petId)?.name+' · '+(customer(visit.customerId)?.tier||'客户')+' · '+moment(visit.start),
        group(selection('寄养笼位','roomId',rooms,profile?.roomId||''),field('紧急联系人及联系方式','contact',profile?.contact||customer(visit.customerId)?.phone||'',{required:true,max:100}),
          note('喂食安排','food',profile?.food||'',true),note('健康、过敏与行为注意','notes',profile?.notes||''),
          note('随身物品','belongings',profile?.belongings||''),note('入住时状态','intake',profile?.intake||''),
          profile?.admission?note('换笼原因（换笼时必填）','transferNote'):toggle('已与客户核对照护要求及拍照事项','confirmed',profile?.confirmed)),
        'boarding.plan',visit.id,'照护单已保存。');
    }
    function openRound(visit) {
      const rounds=care.card(state(),visit.id)?.rounds||[];
      const free=Object.entries(shifts).filter(([key])=>!rounds.some(row=>row.date===care.day()&&row.shift===key));
      if (!free.length) return notify('今天早巡和晚巡都已登记。');
      save('登记在店巡检',pet(visit.petId)?.name+' · '+care.day(),
        group(selection('巡检班次','shift',free,free[0][0]),note('进食和饮水','food','',true),note('排泄、活动和精神状态','activity','',true),
          toggle('已完成笼位清洁','cleaned'),note('异常表现和已采取措施（可留空）','issue')),
        'boarding.round',visit.id,'巡检已保存。');
    }
    async function photoData(file) {
      if (!(file instanceof File)||!file.size) throw Error('请拍摄或选择一张照片。');
      let photo;
      try {photo=await createImageBitmap(file);}
      catch {throw Error('无法读取此照片，请在相册中选择 JPEG、PNG 或 WebP 照片。');}
      try {
        const canvas=document.createElement('canvas');
        const factor=Math.min(1,1440/Math.max(photo.width,photo.height));
        canvas.width=Math.max(1,Math.round(photo.width*factor));
        canvas.height=Math.max(1,Math.round(photo.height*factor));
        const brush=canvas.getContext('2d',{alpha:false});
        brush.fillStyle='#fff';
        brush.fillRect(0,0,canvas.width,canvas.height);
        brush.drawImage(photo,0,0,canvas.width,canvas.height);
        for (const quality of [.86,.72,.58,.43]) {
          const url=canvas.toDataURL('image/jpeg',quality);
          const encoded=url.split(',')[1]||'';
          if (encoded&&encoded.length*3/4<=care.photoBytes) return encoded;
        }
        throw Error('照片太大，请选择分辨率较低的图片。');
      } finally {photo.close();}
    }
    function openPhoto(petId,visitId,phase) {
      if (offline) return;
      const form=editor('拍照存档',pet(petId)?.name+' · '+care.phases[phase],
        '<div class="care-image-fields"><label class="field">拍一张照片<input name="camera" type="file" accept="image/*" capture="environment"></label>'+
        '<label class="field">或从相册选照片<input name="library" type="file" accept="image/*"></label></div>'+
        note('状态备注（例如体表、步态或特殊部位）','note'),async values=>{
          const file=await photoData(values.camera.size?values.camera:values.library);
          ctx.setState((await request('/api/photos',{petId,visitId,phase,note:values.note,file})).state);
        },'照片已归档。');
      form.elements.camera.onchange=()=>{if(form.elements.camera.files.length) form.elements.library.value='';};
      form.elements.library.onchange=()=>{if(form.elements.library.files.length) form.elements.camera.value='';};
    }
    function assetEditor(kind,entry) {
      const supply=kind==='supply';
      save(entry?'编辑'+care.kinds[kind]:'新增'+care.kinds[kind],'编号用于盘点及寄养笼位关联。',
        group(field('名称','name',entry?.name||'',{required:true,max:70}),field('唯一编号','code',entry?.code||'',{required:true,max:32}),
          field('所在区域','area',entry?.area||'',{required:true,max:55}),
          supply&&field('单位','unit',entry?.unit||'',{required:true,max:12}),
          supply&&!entry&&number('期初数量','quantity',0,0,1000000),supply&&number('低库存预警值','minimum',entry?.minimum??0),
          !supply&&number('保养间隔（'+(kind==='cage'?'天':'次')+'，0 表示按需）','serviceEvery',entry?.serviceEvery??0),
          !supply&&field('下次保养日期','nextService',entry?.nextService||'',{type:'date'}),
          field('意外损耗参考成本（元）','unitCost',entry?(entry.cost/100).toFixed(2):'0.00',{required:true,max:12}),
          entry&&toggle('停用此档案','retired',entry.status==='retired')),
        'facility.save',entry?.id||'','档案已保存。',{kind});
    }
    function selectAssetType() {
      const form=showDialog('新增设施或耗材','',selection('档案类别','kind',Object.entries(care.kinds)));
      form.onsubmit=event=>{event.preventDefault();const kind=form.elements.kind.value;close();assetEditor(kind);};
    }
    function logEditor(entry) {
      const types=entry.kind==='supply'?(canManage()?['usage','accident','restock']:['usage','accident']):
        entry.kind==='cage'?(canManage()?['accident','clean','service']:['accident','clean']):
          canManage()?['cycle','accident','service']:['cycle','accident'];
      const first=showDialog('登记设施变动','<p class="hint">'+e(entry.name+' · '+entry.code)+'</p>',selection('变动类型','action',types.map(key=>[key,care.actions[key]])));
      first.onsubmit=event=>{
        event.preventDefault();
        const action=first.elements.action.value;
        const amount=action==='usage'||action==='restock'||action==='cycle'||(action==='accident'&&entry.kind==='supply');
        close();
        save(care.actions[action],entry.name,group(
          amount&&number('数量（'+entry.unit+'）','quantity',1,1,1000000),
          action==='service'&&field('下次保养日期','nextService','',{type:'date'}),
          note(action==='accident'?'损耗原因及已采取措施':'用途或处理结果','note','',true)),
        'facility.log',entry.id,'设施变动已登记。',{action});
      };
    }
    function action(control) {
      const name=control.dataset.action.slice('care-'.length);
      const {id,kind}=control.dataset;
      if (name==='stay') return selectStay(id);
      if (name==='filter-stay') {stayFilter=id;return render();}
      if (name==='filter-facility') {facilityFilter=id;return render();}
      if (name==='archive') return goToPet(id);
      if (name==='pet-photo') return openPhoto(id,'',kind);
      if (name==='add-asset') return selectAssetType();
      const entry=asset(id);
      if (name==='edit-asset'&&entry) return assetEditor(entry.kind,entry);
      if (name==='log-asset'&&entry) return logEditor(entry);
      const visit=state().visits.find(row=>row.id===id&&care.isBoarding(row));
      if (!visit) return;
      if (name==='photo') return openPhoto(visit.petId,id,kind);
      if (name==='plan') return openPlan(visit);
      if (name==='admit') return save('确认寄养入住','请核对入住照片、照护单与笼位，再确认入住。','','boarding.admit',id,'入住已登记。');
      if (name==='round') return openRound(visit);
      if (name==='resolve') return save('复核巡检异常','记录处理结果和客户沟通情况。',note('处理及沟通结果','note','',true),'boarding.resolve',id,'异常复核已保存。',{roundId:kind});
      if (name==='checkout') return save('确认离店交接','照片、交接记录与宠物档案会一并存档，笼位转入待消毒。',
        note('离店状态及交接结果','note','',true)+toggle('已与接宠人核对状态及随身物品','confirmed'),
        'boarding.checkout',id,'离店交接已完成，可以结算。');
    }
    function change(target) {
      if (target.id==='care-use-date'&&target.value) {useDate=target.value;render();}
    }
    return {boarding,facilities,petArchive,selectStay,action,change};
  }
  globalThis.PetDeskCareUi={create};
})();
