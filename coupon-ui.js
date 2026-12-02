(function () {
  'use strict';
  const vip=globalThis.PetDeskCoupons, store=globalThis.PetDeskStore;

  function create(ctx) {
    const {state,user,escape:e,button,badge,head,section,empty,field,link,showDialog,run,notify,render,operation,close,briefTime}=ctx;
    const canManage=()=>user().role!=='clerk';
    const member=id=>state().customers.find(row=>row.id===id);
    const terms=row=>'满 '+store.money(row.minimum)+' 减 '+store.money(row.amount);
    let selected='', filter='';
    const act=(label,action,id='',look='outline')=>button(label,'coupon-'+action,{look,extra:'data-id="'+e(id)+'"'});
    const actions=(...items)=>'<div class="actions">'+items.filter(Boolean).join('')+'</div>';
    const card=(glyph,title,subtitle,body)=>'<section class="card">'+head(glyph,title,subtitle)+body+'</section>';
    const stat=(label,value,detail)=>'<div class="card care-stat"><span>'+e(label)+'</span><strong>'+e(value)+'</strong><small>'+e(detail)+'</small></div>';
    const select=(label,name,choices,chosen='',placeholder='请选择')=>'<label class="field">'+e(label)+'<select name="'+e(name)+'" required><option value="">'+e(placeholder)+'</option>'+
      choices.map(([key,text])=>'<option value="'+e(key)+'" '+(chosen===key?'selected':'')+'>'+e(text)+'</option>').join('')+'</select></label>';

    function open(id='') {
      selected=id;
      filter='';
      if (location.hash==='#coupons') render();
      else location.hash='coupons';
    }
    function templateCard(row) {
      return '<article class="vip-template"><div><h3>'+e(row.name)+'</h3><p>'+e(vip.scopes[row.scope]+' · '+row.validDays+' 天')+'</p></div>'+
        '<strong>'+e(terms(row))+'</strong>'+actions(row.active?act('发给 VIP','issue',row.id,'primary'):badge('已停用','gray'),act('编辑模板','template',row.id))+'</article>';
    }
    function walletRow(st,row) {
      const current=vip.status(st,row);
      return '<article class="vip-wallet"><div><span class="vip-wallet-value">'+e(store.money(row.amount))+'</span><small>'+e('满 '+store.money(row.minimum))+'</small></div>'+
        '<div class="vip-wallet-info"><h3>'+e(row.name)+' '+badge(vip.statuses[current],current==='available'?'':current==='used'?'amber':'gray')+'</h3>'+
        '<p>'+e((member(row.customerId)?.name||'VIP')+' · '+vip.scopes[row.scope]+' · 至 '+row.expires)+'</p><code>'+e(row.code)+'</code></div>'+
        actions(current==='available'&&act('复制券码','copy',row.id),canManage()&&['available','ineligible'].includes(current)&&act('作废','void',row.id))+'</article>';
    }
    function page() {
      const st=state();
      const members=st.customers.filter(row=>row.tier==='VIP');
      const available=st.coupons.filter(row=>vip.status(st,row)==='available');
      const used=st.coupons.filter(row=>vip.status(st,row)==='used');
      const list=st.coupons.filter(row=>(!selected||row.customerId===selected)&&(!filter||vip.status(st,row)===filter));
      const history=st.couponEvents.filter(log=>!selected||st.coupons.some(row=>row.id===log.couponId&&row.customerId===selected));
      return section('VIP 优惠券','给指定 VIP 发券，收银时模拟核销。每单可用一张券。',actions(
        link('打开收银台','orders'),canManage()&&act('发放优惠券','issue','','primary')))+
        '<div class="store-stats care-stats">'+stat('VIP 客户',members.length+' 位','按客户档案会员等级')+
        stat('可用优惠券',available.length+' 张','结算时可选或输入券码')+
        (canManage()?stat('已核销',used.length+' 张','整单退款后可按原条件恢复')+stat('券模板',st.couponTemplates.length+' 个','按消费范围设置满减'):'')+'</div>'+
        '<div class="store-stack">'+(canManage()?card('receipt','发券模板','支持全店、寄养、到店服务和零售满减',
          actions(act('新增模板','template'))+(st.couponTemplates.length?'<div class="vip-template-grid">'+st.couponTemplates.map(templateCard).join('')+'</div>':empty('还没有券模板。'))):'')+
        card('users','会员券包',e(list.length+' 张'),
          '<div class="actions vip-filters"><label class="field">选择客户<select id="vip-customer"><option value="">全部客户</option>'+
          st.customers.filter(row=>row.tier==='VIP'||st.coupons.some(coupon=>coupon.customerId===row.id)).map(row=>'<option value="'+e(row.id)+'" '+(selected===row.id?'selected':'')+'>'+e(row.name+' · '+row.tier)+'</option>').join('')+'</select></label>'+
          (canManage()?'<label class="field">券状态<select id="vip-status"><option value="">全部状态</option>'+Object.entries(vip.statuses).map(([key,text])=>
            '<option value="'+e(key)+'" '+(filter===key?'selected':'')+'>'+e(text)+'</option>').join('')+'</select></label>':'')+'</div>'+
          (list.length?'<div class="vip-wallet-list">'+list.map(row=>walletRow(st,row)).join('')+'</div>':empty('当前筛选没有优惠券。')))+
        (canManage()?card('note','核销流水','记录发放、模拟核销、退款冲销和作废',history.length?'<div class="store-table-wrap"><table class="store-table"><thead><tr><th>动作</th><th>券码 / 订单</th><th>操作人 / 时间</th><th>备注</th></tr></thead><tbody>'+
          history.slice(0,80).map(row=>{
            const coupon=st.coupons.find(coupon=>coupon.id===row.couponId);
            return '<tr><td>'+e(vip.events[row.action])+'</td><td><strong>'+e(coupon?.code||row.couponId)+'</strong>'+
              (row.orderId?'<small>'+e(row.orderId)+'</small>':'')+'</td><td>'+e(row.actor+' · '+briefTime(row.at))+'</td><td>'+e(row.note||'—')+'</td></tr>';
          }).join('')+'</tbody></table></div>':empty('还没有核销或发券流水。')):'')+'</div>';
    }
    function dialog(title,fields,save) {
      const form=showDialog(title,'',fields);
      form.onsubmit=event=>{
        event.preventDefault();
        run(event.submitter,async()=>{
          const message=await save(Object.fromEntries(new FormData(form)),form);
          close();
          render();
          notify(message);
        },form);
      };
    }
    function issue(templateId) {
      const st=state(),templates=st.couponTemplates.filter(row=>row.active),members=st.customers.filter(row=>row.tier==='VIP');
      if (!templates.length||!members.length) return notify('需要有已启用的模板和 VIP 客户才可发券。',true);
      dialog('发放 VIP 优惠券',
        select('VIP 客户','customerId',members.map(row=>[row.id,row.name]),selected)+
        select('券模板','templateId',templates.map(row=>[row.id,row.name+' · '+terms(row)]),templateId),
        async args=>{
          const coupon=await operation('coupon.issue',args);
          selected=coupon.customerId;
          filter='';
          return '优惠券已发放 · '+coupon.code;
        });
    }
    function template(id) {
      const row=state().couponTemplates.find(item=>item.id===id);
      const yuan=value=>value===undefined?'':(value/100).toFixed(2);
      dialog(row?'编辑券模板':'新增券模板','<div class="form-grid">'+
        field('券名称','name',row?.name||'',{required:true,max:60})+
        select('适用范围','scope',Object.entries(vip.scopes),row?.scope||'all')+
        field('消费门槛（元）','minimum',yuan(row?.minimum),{required:true,max:12})+
        field('抵扣金额（元）','amount',yuan(row?.amount),{required:true,max:12})+
        '<label class="field">有效天数<input type="number" name="validDays" min="1" max="365" value="'+e(row?.validDays||30)+'" required></label>'+
        '<label class="tick"><input type="checkbox" name="active" '+(row?.active===false?'':'checked')+'>启用模板</label></div>',
        async(args,form)=>{await operation('coupon.template',{...args,id,active:form.elements.active.checked});return '券模板已保存。';});
    }
    function action(control) {
      const {id,action}=control.dataset;
      if (action==='coupon-open') return open(id);
      if (action==='coupon-issue') return issue(id);
      if (action==='coupon-template') return template(id);
      const coupon=state().coupons.find(row=>row.id===id);
      if (!coupon) return;
      if (action==='coupon-void') return dialog('作废 '+e(coupon.name),
        field('作废原因','note','',{required:true,multiline:true,max:200}),async args=>{
          await operation('coupon.void',{id,...args});
          return '优惠券已作废。';
        });
      if (action==='coupon-copy') return run(control,async()=>{
        if (navigator.clipboard?.writeText) {
          try {await navigator.clipboard.writeText(coupon.code);return notify('券码已复制。');}
          catch {}
        }
        const code=control.closest('.vip-wallet').querySelector('code');
        const range=document.createRange();
        range.selectNodeContents(code);
        const selection=window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        notify('已选中券码，可复制。');
      });
    }
    function change(target) {
      if (target.id==='vip-customer') {selected=target.value;render();}
      if (target.id==='vip-status') {filter=target.value;render();}
    }
    return {page,action,change};
  }
  globalThis.PetDeskCouponUi={create};
})();
