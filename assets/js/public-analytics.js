// Load GA4 on the public origin only, with affirmative permission.
// Keep query strings, fragments, page titles and referring URLs out of page views.
(()=>{
  if(location.origin!=="https://scholyn.in" || navigator.globalPrivacyControl || navigator.doNotTrack==="1")return;
  const key="scholyn.analytics.consent", id="G-FMX3PL38LR";
  const preference=document.createElement("label"), toggle=document.createElement("input");
  preference.style.cssText="display:block;padding:12px;text-align:center;font:14px system-ui;background:white;color:#193351";
  toggle.type="checkbox";
  try {toggle.checked=localStorage.getItem(key)==="yes";}catch{return;}
  preference.append(toggle," Allow usage statistics with Google Analytics");
  (document.querySelector("footer")||document.body).append(preference);
  function start(){
    if(!toggle.checked || window["ga-disable-"+id]===false)return;
    window["ga-disable-"+id]=false;
    window.dataLayer=window.dataLayer||[];
    function gtag(){window.dataLayer.push(arguments);}
    gtag("consent","default",{ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied",analytics_storage:"granted"});
    gtag("js",new Date());
    gtag("config",id,{page_location:location.origin+location.pathname,page_referrer:"",page_title:location.pathname,
      allow_google_signals:false,allow_ad_personalization_signals:false});
    const tag=document.createElement("script");
    tag.async=true;
    tag.referrerPolicy="no-referrer";
    tag.src="https://www.googletagmanager.com/gtag/js?id="+id;
    document.head.append(tag);
  }
  toggle.onchange=()=>{
    try{localStorage.setItem(key,toggle.checked?"yes":"no");}catch{toggle.checked=false;}
    if(toggle.checked)start();
    else window["ga-disable-"+id]=true;
  };
  start();
})();
