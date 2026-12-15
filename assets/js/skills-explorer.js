(() => {
 const input=document.getElementById('skills-search');
 const cards=[...document.querySelectorAll('[data-skill]')];
 const sections=[...document.querySelectorAll('.skills-category')];
 const count=document.getElementById('skills-count');
 const empty=document.getElementById('skills-empty');
 function filter(){const query=input.value.trim().toLowerCase();let visible=0;for(const card of cards){card.hidden=!card.textContent.toLowerCase().includes(query);if(!card.hidden)visible++;}for(const section of sections){section.hidden=!section.querySelector('[data-skill]:not([hidden])');}count.textContent=visible+' of '+cards.length+' skills';empty.hidden=visible!==0;}
 input.addEventListener('input',filter);
 for(const link of document.querySelectorAll('.skills-categories a'))link.addEventListener('click',()=>{input.value='';filter();});
 const initialQuery=new URLSearchParams(location.search).get('q');
 if(initialQuery)input.value=initialQuery;
 document.getElementById('skills-filter').hidden=false;filter();
})();
