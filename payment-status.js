(()=>{
 const heading=document.getElementById('payment-title'),lead=document.getElementById('payment-message'),badge=document.getElementById('payment-badge');
 const buttons=[...document.querySelectorAll('[data-product-access]')],delivery=document.querySelector('.delivery');
 const form=document.getElementById('delivery-email-form'),mailStatus=document.getElementById('email-status'),retry=document.getElementById('check-payment');
 let purchase=null,attempts=0,timer,running=false,approved=false;
 try{
  const token=new URLSearchParams(location.hash.slice(1)).get('purchase'),id=new URLSearchParams(location.search).get('order_id');
  purchase=JSON.parse(localStorage.getItem('ast_purchase')||'null');
  if(token&&/^[a-f0-9]{64}$/.test(token)&&/^ORD[A-Z0-9]+$/i.test(id||''))purchase={orderId:id,token};
  if(purchase)localStorage.setItem('ast_purchase',JSON.stringify(purchase));
 }catch{}
 // Remove the bearer capability and provider parameters before any further navigation.
 history.replaceState(null,'',location.pathname);
 window.dispatchEvent(new Event('ast-payment-url-clean'));
 async function post(path,extra={}){const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...purchase,...extra})});const d=await r.json();if(!r.ok)throw Error(d.error||'request_failed');return d}
 function pending(){heading.textContent='Estamos conferindo seu pagamento.';lead.textContent='Se você pagou agora, a atualização pode levar alguns instantes.';badge.textContent='Aguardando confirmação'}
 async function check(){
  if(running||approved)return;running=true;attempts++;retry.hidden=true;
  try{
   const state=await post('/api/status');
   if(state.status==='approved'){
    approved=true;clearTimeout(timer);
    try{const key='meta_'+state.purchaseEventId;if(window.fbq&&state.purchaseEventId&&!localStorage.getItem(key)){fbq('track','Purchase',{value:19.90,currency:'BRL'},{eventID:state.purchaseEventId});localStorage.setItem(key,'1')}}catch{}
history.replaceState(null,'','/obrigado');
    heading.innerHTML='Obrigado pela <span>confiança.</span>';lead.textContent='Seu Academia Sem Trava está liberado. Toque no botão abaixo para abrir a pasta com os 8 materiais e começar.';badge.textContent='✓ Pagamento confirmado';
    document.querySelector('.secure').textContent='Compra concluída • acesso liberado';
    delivery.hidden=false;buttons.forEach(b=>b.hidden=false);document.getElementById('access-note').hidden=false;
    mailStatus.textContent=state.emailStatus==='sent'?'As instruções de acesso também foram enviadas por e-mail. Confira a caixa de entrada e o spam.':'Seu acesso já está disponível. A entrega por e-mail está pendente; você pode abrir e salvar os materiais agora.';
    form.hidden=!state.needsEmail;
    try{localStorage.removeItem('ast_checkout_key')}catch{}
    return;
   }
   if(state.status==='failed'){
    heading.textContent='Não foi possível concluir o pagamento.';lead.textContent='Você pode voltar à página inicial e tentar novamente com outro meio de pagamento.';badge.textContent='Pagamento não concluído';clearTimeout(timer);return;
   }
   pending();
  }catch{lead.textContent='Ainda não conseguimos consultar a confirmação. Seu acesso será liberado somente após a validação do pagamento.'}
  finally{running=false}
  if(attempts<30)timer=setTimeout(check,10000);else{retry.hidden=false;lead.textContent='A confirmação ainda não chegou. Você pode consultar novamente daqui a alguns instantes.'}
 }
 retry.addEventListener('click',()=>{clearTimeout(timer);attempts=0;check()});
 buttons.forEach(button=>button.addEventListener('click',async event=>{event.preventDefault();if(!approved)return;button.setAttribute('aria-busy','true');try{const result=await post('/api/access');location.assign(result.url)}catch{mailStatus.textContent='Não conseguimos abrir os materiais agora. Tente novamente em instantes.'}finally{button.removeAttribute('aria-busy')}}));
 form.addEventListener('submit',async event=>{event.preventDefault();const submit=form.querySelector('button');submit.disabled=true;try{const result=await post('/api/delivery-email',{email:form.querySelector('input').value.trim()});mailStatus.textContent=result.emailStatus==='sent'?'Instruções enviadas por e-mail. Confira também o spam.':'E-mail registrado. A entrega está pendente; o botão de acesso continua disponível.';form.hidden=true}catch{mailStatus.textContent='Não foi possível registrar esse e-mail. Confira o endereço e tente novamente.'}finally{submit.disabled=false}});
 if(purchase){pending();check()}else{heading.textContent='Vamos confirmar seu acesso.';badge.textContent='Acesso protegido';lead.textContent='Abra esta página pelo retorno da sua compra ou utilize as instruções de acesso recebidas por e-mail.'}
})();
