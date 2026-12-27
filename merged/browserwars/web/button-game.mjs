import {fragment} from './model.mjs';
import {styles,available,packButton,unpackButton,grade,firstMatch} from './button-model.mjs';

const el=id=>document.getElementById(id);
function node(type,text,cls=''){
  const item=document.createElement(type);
  item.textContent=text;
  item.className=cls;
  return item;
}
const short=r=>(r.family==='ie'?'IE':r.name)+' '+r.version;
const monthName=month=>new Date(month+'-01T00:00:00Z').toLocaleDateString('en-CA',{timeZone:'UTC',year:'numeric',month:'long'});
function jump(id,focusId=id){
  el(focusId).focus({preventScroll:true});
  el(id).scrollIntoView({block:'start'});
}

export function mountButtonGame({db,propertyURL,dateURL,lab,inspect,showTime}){
  const game=el('button-game');
  const deck=available(db);
  const choices=[...styles.keys()].filter(k=>Object.hasOwn(db.features,k));
  const played=new Map();
  const controls=new Map();
  const picker=el('button-round');
  const target=el('target');
  let item,answered;
  el('go-time').onclick=showTime;
  el('go-lab').onclick=()=>jump('compare-label');
  if(!deck.length){
    el('go-game').hidden=el('use-versions').hidden=true;
    return ()=>{};
  }

  function draw(element,props){
    element.classList.add('sample-button');
    for(const prop of choices)element.style.setProperty(prop,props.includes(prop)?db.features[prop].value:'');
  }
  function preview(plain){
    draw(target,plain?[]:item.props);
    target.setAttribute('aria-pressed',String(plain));
    el('target-note').textContent=plain?'Press to restore effects':'Press to see it plain';
  }
  target.onclick=()=>preview(target.getAttribute('aria-pressed')==='false');

  function shareCode(){
    return packButton(item,answered);
  }
  function write(){
    history.replaceState(null,'',shareCode());
  }
  function choose(next){
    item=next;
    answered=false;
    game.hidden=false;
    write();
    render();
    jump('button-game','button-heading');
  }
  function change(next){
    item={...item,...next,id:'custom'};
    write();
    render();
  }
  function source(title,url){
    const a=node('a',title);
    a.href=url;
    a.target='_blank';
    a.rel='noopener noreferrer';
    return a;
  }

  // Use the actual effect values from the same extract as the lab. Only the
  // property-level yes/no decisions come from the historical release.
  function comparison(){
    const {left,right,props,prefix}=item;
    const {sides}=grade(db,item);
    const feature=props.find(prop=>sides[0].matched.includes(prop)!==sides[1].matched.includes(prop)) || props[0];
    return {left,right,feature,prefix,month:undefined};
  }
  function reveal({answer,sides},guess){
    const who=answer==='both'?'Both browsers':answer==='neither'?'Neither browser':short(sides[answer==='left'?0:1].release)+' only';
    const verdict=guess===null?'':guess===answer?'Correct! ':'Answer · ';
    el('button-result').textContent=verdict+who;
    el('button-matches').replaceChildren();
    for(const {release,full,matched,checks} of sides){
      const card=node('div','',full?'has-all':'has-gap');
      const label=source(short(release)+' · '+release.date.slice(0,4),dateURL(release.family));
      const backdrop=node('div','','guestbook');
      const copy=node('span','Sign guestbook');
      draw(copy,matched);
      backdrop.append(copy);
      const note=full?'Full match':'Missing '+checks.filter(c=>!c.on).map(c=>styles.get(c.key).toLowerCase()).join(', ');
      card.append(label,backdrop,node('strong',note));
      el('button-matches').append(card);
    }
    const when=firstMatch(db,item);
    const twin=sides[0].release.family===sides[1].release.family;
    const finding=el('button-finding');
    if(when){
      const month=node('a',monthName(when.month));
      month.id='inspect-month';
      month.href=fragment({...comparison(),month:when.month,view:'history'});
      const names=when.ids.map(id=>short(db.releases.get(id))).join(' and ');
      const intro=twin?'First matching month':'First month both families matched';
      finding.replaceChildren(intro+' · ',month,' ('+names+').');
    }else finding.textContent='No matching month in this edition.';
  }

  function render(guess=null,missing=false){
    el('button-warning').hidden=!missing;
    el('button-shared').textContent='';
    el('button-link').hidden=true;
    const custom=item.id==='custom';
    picker.replaceChildren(...deck.map((r,i)=>new Option((i+1)+' · '+r.label,r.id)));
    if(custom)picker.add(new Option('Your design','custom'));
    picker.value=item.id;
    const correct=[...played.values()].filter(Boolean).length;
    el('button-score').textContent=custom?'Practice':correct+' correct · '+played.size+'/'+deck.length;
    el('button-next').textContent=!custom && played.size===deck.length?'Restart score':'Next pair →';
    const report=grade(db,item);
    const [a,b]=report.sides.map(s=>s.release);
    const same=a.family===b.family;
    const title=el('button-heading');
    title.textContent=answered?'Guestbook results':same?'Which version drew it?':'Who could draw it?';
    preview(false);
    for(const [key,control] of controls){
      const on=item.props.includes(key);
      control.checked=on;
      control.disabled=on && item.props.length===1;
    }
    el('game-prefix').checked=item.prefix;
    el('button-answer').hidden=el('button-again').hidden=!answered;
    el('button-play').hidden=answered;
    el('button-question').textContent=(item.props.length===1?styles.get(item.props[0]):'All '+item.props.length+' effects')+
      (item.prefix?' · Prefixes allowed':' · Plain CSS only');
    for(const [side,r] of [['left',a],['right',b]]){
      const button=el('guess-'+side);
      button.replaceChildren(node('b',short(r)),node('span',r.date.slice(0,4)));
      button.setAttribute('aria-label',r.name+' '+r.version+' only, '+r.date.slice(0,4));
      button.title=r.name+' '+r.version+' only';
    }
    if(answered)reveal(report,guess);
    const refs=el('button-sources');
    refs.replaceChildren('MDN · '+db.edition);
    for(const prop of item.props)refs.append(' · ',source(prop,propertyURL(prop)));
  }
  for(const key of choices){
    const label=node('label','');
    const input=node('input','');
    input.type='checkbox';
    input.value=key;
    controls.set(key,input);
    label.append(input,node('span',styles.get(key)));
    el('effects').append(label);
    input.onchange=()=>change({props:choices.filter(k=>controls.get(k).checked)});
  }
  el('game-prefix').onchange=e=>change({prefix:e.target.checked});
  for(const guess of ['left','right','both','neither']){
    el('guess-'+guess).onclick=()=>{
      if(answered)return;
      if(item.id!=='custom' && !played.has(item.id))played.set(item.id,guess===grade(db,item).answer);
      answered=true;
      write();
      render(guess);
      el('button-result').focus({preventScroll:true});
      el('button-answer').scrollIntoView({block:'nearest'});
    };
  }

  picker.onchange=()=>choose(deck.find(r=>r.id===picker.value)||item);
  el('button-next').onclick=()=>{
    const current=deck.indexOf(item);
    if(current>=0 && played.size===deck.length){
      played.clear();
      choose(deck[0]);
      return;
    }
    const remaining=[...deck.slice(current+1),...deck.slice(0,current+1)];
    choose(remaining.find(r=>!played.has(r.id))||deck[0]);
  };
  el('button-again').onclick=()=>choose(item);
  el('button-surprise').onclick=()=>{
    const pairs=deck.filter(r=>r.id!==item.id);
    choose(pairs[Math.floor(Math.random()*pairs.length)]||item);
  };
  el('button-copy').onclick=async()=>{
    const link=new URL(shareCode(),location.href).href;
    try{
      await navigator.clipboard.writeText(link);
      el('button-shared').textContent='Copied without your score.';
    }catch{
      el('button-link').hidden=false;
      el('button-link').value=link;
      el('button-link').select();
      el('button-shared').textContent='Copy the selected link.';
    }
  };
  el('button-details').onclick=()=>inspect(comparison());
  el('go-game').onclick=()=>choose(item||deck[0]);
  el('use-versions').onclick=()=>{
    const {left,right,feature,prefix}=lab();
    if(left!==right)choose({id:'custom',left,right,props:[choices.includes(feature)?feature:choices[0]],prefix});
  };
  return hash=>{
    const params=new URLSearchParams(hash.slice(1));
    game.hidden=Boolean(hash) && !params.has('button');
    if(!game.hidden){
      const state=unpackButton(db,hash);
      item=state.item;
      answered=state.answered;
      render(null,state.missing);
    }
  };
}
