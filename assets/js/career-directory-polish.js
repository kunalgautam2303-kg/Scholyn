(() => {
  const section=document.querySelector('[aria-labelledby="approved-careers-title"]');
  if(!section||section.dataset.directoryReady==='true') return;
  section.dataset.directoryReady='true';
  section.classList.add('career-directory');

  const list=section.querySelector('ul');
  if(!list) return;
  const items=[...list.querySelectorAll('li')];

  const toolbar=document.createElement('div');
  toolbar.className='career-directory-toolbar';
  toolbar.innerHTML='<label class="career-directory-search"><i class="bi bi-search"></i><span class="sr-only">Search all careers</span><input type="search" placeholder="Search all available careers"></label><span class="career-directory-count"><strong></strong> careers shown</span>';
  list.before(toolbar);

  const input=toolbar.querySelector('input');
  const number=toolbar.querySelector('strong');
  const button=document.createElement('button');
  button.type='button';
  button.className='career-directory-more';
  button.textContent='Show all careers';
  section.append(button);

  let expanded=false;

  function render(){
    const query=input.value.trim().toLowerCase();
    let visible=0;
    items.forEach((item,index)=>{
      const match=!query||item.textContent.toLowerCase().includes(query);
      const withinLimit=query||expanded||index<90;
      item.hidden=!(match&&withinLimit);
      if(!item.hidden) visible+=1;
    });
    number.textContent=String(visible);
    button.hidden=Boolean(query)||expanded||items.length<=90;
  }

  input.addEventListener('input',render);
  button.addEventListener('click',()=>{expanded=true;render();});
  render();
})();
