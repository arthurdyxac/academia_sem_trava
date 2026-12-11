(()=>{
 let busy=false;
 document.querySelectorAll('.checkout-link').forEach(link=>{
  link.href='#oferta';link.removeAttribute('target');
  link.addEventListener('click',async event=>{
   event.preventDefault();if(busy)return;busy=true;
   const label=link.textContent;link.textContent='Abrindo pagamento…';link.setAttribute('aria-busy','true');
   let message=document.getElementById('checkout-message');
   if(!message){message=document.createElement('p');message.id='checkout-message';message.setAttribute('role','alert');message.style.cssText='color:#ff858b;font-size:.9rem';link.after(message)}
   message.textContent='';
   try{
    let key=localStorage.getItem('ast_checkout_key');
    if(!key){key=crypto.randomUUID();localStorage.setItem('ast_checkout_key',key)}
    const response=await fetch('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({offerId:'completo'})});
    const data=await response.json();
    if(!response.ok){if(data.error==='checkout_expired')localStorage.removeItem('ast_checkout_key');throw Error('checkout')}
    localStorage.setItem('ast_purchase',JSON.stringify({orderId:data.orderId,token:data.token}));
    try{const eventID='ast_InitiateCheckout_'+data.orderId;if(window.fbq&&!localStorage.getItem(eventID)){fbq('track','InitiateCheckout',{value:19.90,currency:'BRL'},{eventID});localStorage.setItem(eventID,'1')}}catch{}
    location.assign(data.checkoutUrl);
   }catch{message.textContent='Não conseguimos abrir o pagamento agora. Tente novamente em instantes.'}
   finally{busy=false;link.textContent=label;link.removeAttribute('aria-busy')}
  });
 });
})();
