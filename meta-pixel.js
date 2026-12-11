(()=>{
 if(window.astMetaInitialized)return;
 window.astMetaInitialized=true;
 // Do not let payment return parameters/capabilities reach analytics.
 if(location.pathname!=='/'&&location.pathname!=='/index.html'){window.addEventListener('ast-payment-url-clean',start,{once:true});return}start();
 function start(){
 if(navigator.globalPrivacyControl||navigator.doNotTrack==='1')return;
 !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
 fbq('init','__META_PIXEL_ID__');
 fbq('track','PageView',{}, {eventID:'ast_PageView_'+crypto.randomUUID()});
 const click=new URLSearchParams(location.search).get('fbclid');
 if(click&&/^[A-Za-z0-9_-]{1,500}$/.test(click))document.cookie='_fbc=fb.1.'+Date.now()+'.'+click+'; Path=/; Max-Age=7776000; SameSite=Lax; Secure';
 const offer=document.getElementById('oferta');
 if(offer){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){fbq('track','ViewContent',{content_ids:['completo'],content_type:'product',currency:'BRL',value:19.90},{eventID:'ast_ViewContent_'+crypto.randomUUID()});observer.disconnect()}},{threshold:0.1});observer.observe(offer)}
}
})();
