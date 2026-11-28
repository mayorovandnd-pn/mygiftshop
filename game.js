const app=document.getElementById('app');
const announcer=document.getElementById('live');
const restartDialog=document.getElementById('restart-dialog');
const giftGroups=[
  ['ball'],['card','card-pink','card-blue'],['book','book-purple','book-red','book-green'],['bike'],
  ['flower','flower-pink','flower-yellow'],['bag'],['teddy_bear'],['cake']
];
const giftLabels={flower:'red flower','flower-pink':'pink flower','flower-yellow':'yellow flower',
  book:'blue book','book-purple':'purple book','book-red':'red book','book-green':'green book',bike:'bike',
  card:'yellow card','card-pink':'pink card','card-blue':'blue card',teddy_bear:'teddy bear',cake:'cake',bag:'bag',ball:'ball'};
const customers=['yellow','wave','blue','pink','football','reader','camera','skater','baker','explorer'];
const colours=['pink','blue','yellow','green','purple','red'];
const roundSize=2;
const maxCount=5;

function shuffle(items) {
  const result=[...items];
  for(let i=result.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}

function createShift() {
  const shelf=giftGroups.map(variants=>({gift:shuffle(variants)[0],target:1+Math.floor(Math.random()*maxCount),count:0}));
  const kids=shuffle(customers);
  const orders=VOICE_ORDERS.map(({gift,colour,src},index)=>({slot:giftGroups.findIndex(group=>group.includes(gift)),kid:kids[index],colour,src}));
  return {phase:'intro',shelf,orders,round:0,placements:[],traySlot:null,customer:0,chosenGift:null,chosenBox:null,feedback:null};
}

let game=createShift();
let orderAudio=null;
const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const picture=(id,className='',alt='')=>'<img'+(className?' class="'+className+'"':'')+' src="'+ART[id]+'" alt="'+escapeHtml(alt)+'" draggable="false">';
const roundSlots=()=>[game.round*roundSize,game.round*roundSize+1];
const order=()=>game.orders[game.customer];
const announce=message=>{announcer.textContent=message;};

function stopOrderAudio() {
  orderAudio?.pause();
  orderAudio=null;
}

function playOrderAudio() {
  stopOrderAudio();
  const src=order()?.src;
  if(game.phase!=='order'||!src) return;
  orderAudio=new Audio(src);
  // A separate replay button remains available if the browser blocks automatic playback.
  void orderAudio.play().catch(()=>{});
}

function button(content,action,value='',{kind='primary',label,selected,disabled=false,attributes=''}={}) {
  return '<button type="button" class="'+kind+'" data-action="'+action+'" data-value="'+value+'"'+
    (label?' aria-label="'+escapeHtml(label)+'"':'')+(selected===undefined?'':' aria-pressed="'+selected+'"')+
    (disabled?' disabled':'')+(attributes?' '+attributes:'')+'>'+content+'</button>';
}

const stepButton=(symbol,label,action,value='',options={})=>button('<span class="button-symbol" aria-hidden="true">'+symbol+'</span><span>'+label+'</span>',action,value,options);

function progress(total,active,complete) {
  return '<div class="progress-dots" aria-label="'+complete+' of '+total+' complete">'+Array.from({length:total},(_,index)=>
    '<i class="'+(index<complete?'filled':index===active?'current':'')+'"></i>').join('')+'</div>';
}

function copies(gift,count) {
  return Array.from({length:count},()=>picture(gift)).join('');
}

function shelfView() {
  const stocking=game.phase==='stock';
  const serving=game.phase==='order';
  const remembering=game.phase==='remember';
  const practice=stocking||remembering;
  const rows=practice?roundSlots().map(index=>[index]):[[0,1,2,3],[4,5,6,7]];
  return '<div class="shelves" role="group" aria-label="Shop shelves">'+rows.map((slots,row)=>
    '<div class="shelf shelf-'+row+(practice?' is-practice':'')+'">'+slots.map(index=>{
      const {gift,count:placed,target}=game.shelf[index];
      const count=remembering?target:placed;
      const chosen=serving&&game.chosenGift===index;
      const wrong=chosen&&game.feedback?.gift;
      const things='<span class="shelf-gifts" style="--copies:'+Math.max(1,count)+'">'+(count?copies(gift,count):stocking?picture(gift,'ghost'):'')+'</span>';
      if(stocking) return button(things,'place',index,{kind:'shelf-bay shelf-drop'+(game.feedback?.slots?.includes(index)?' is-wrong':''),
        label:'Shelf for '+giftLabels[gift]+'. '+count+' placed.',attributes:'data-drop-slot="'+index+'"'});
      if(!serving) return '<div class="shelf-bay" aria-label="'+count+' '+giftLabels[gift]+'">'+things+'</div>';
      return button(things+'<b class="shelf-number">'+(index+1)+'</b>','gift',index,{kind:'shelf-bay shelf-button'+(wrong?' is-wrong':''),
        label:(index+1)+', '+giftLabels[gift]+', '+count+' available',disabled:!count,selected:chosen});
    }).join('')+'</div>').join('')+'</div>';
}

function stockTray() {
  return '<div class="stock-tray" role="group" aria-label="Gifts to put on the shelves">'+roundSlots().map(index=>{
    const {gift}=game.shelf[index];
    return button(picture(gift)+'<span class="tray-grip" aria-hidden="true">⠿</span>','tray',index,{kind:'tray-item',
      label:'Pick up a '+giftLabels[gift],selected:game.traySlot===index,attributes:'data-drag-slot="'+index+'"'});
  }).join('')+'</div>';
}

function boxShelf() {
  return '<div class="box-shelf'+(game.feedback?.box?' is-wrong':'')+'" role="group" aria-label="Gift boxes on the shop counter">'+colours.map(colour=>
    button(picture('box-'+colour),'box',colour,{kind:'box-choice',label:colour+' box',selected:game.chosenBox===colour})).join('')+'</div>';
}

function scene(arrival) {
  const serving=game.phase==='order';
  const served=game.phase==='served';
  const active=serving||served;
  const thisOrder=active?order():null;
  const request=serving?'<div class="order-bubble" aria-label="Order"><figure>'+picture(game.shelf[thisOrder.slot].gift,'',giftLabels[game.shelf[thisOrder.slot].gift])+'</figure><span aria-hidden="true">+</span><figure>'+picture('box-'+thisOrder.colour,'',thisOrder.colour+' box')+'</figure></div>':'';
  const packed=served?'<div class="packed-box">'+picture('box-'+thisOrder.colour,'',thisOrder.colour+' box')+picture('ribbon','parcel-bow')+'</div>':'';
  return '<section class="scene phase-'+game.phase+'" aria-label="Inside Mum’s Gift Shop"><div class="shop-room">'+picture('shop','shop-background')+
    shelfView()+(game.phase==='stock'?stockTray():'')+
    (active?'<div class="visitor">'+picture('kid-'+thisOrder.kid,arrival?'child is-arriving':'child','A customer')+'</div>'+request+packed:'')+'</div>'+
    (serving?boxShelf():'')+'</section>';
}

function memory() {
  return '<p class="instruction">Look at both shelves. Remember how many gifts are on each one.</p><div class="actions">'+stepButton('✓','Ready','ready')+'</div>';
}

function stocking() {
  return '<p class="instruction">Drag the gifts onto the shelves, one at a time.</p>'+
    (game.feedback?'<p class="hint retry">Check the highlighted shelf.</p>':'')+'<div class="actions">'+
    stepButton('◉','Look again','look','',{kind:'secondary'})+
    stepButton('↶','Undo','undo','',{kind:'secondary',disabled:!game.placements.length})+
    stepButton('✓','Check','check','',{disabled:roundSlots().some(index=>!game.shelf[index].count)})+'</div>';
}

function orderPanel() {
  const requested=order();
  const picked=game.chosenGift===null?null:game.shelf[game.chosenGift];
  const box=game.chosenBox;
  return '<div class="order-card" aria-label="Requested gift and box"><div>'+picture(game.shelf[requested.slot].gift,'',giftLabels[game.shelf[requested.slot].gift])+'</div><span aria-hidden="true">+</span><div>'+picture('box-'+requested.colour,'',requested.colour+' box')+'</div></div>'+
    '<div class="actions">'+stepButton('🔊','Listen again','listen','',{kind:'secondary'})+'</div>'+
    '<p class="instruction">Tap the gift and the box in the shop.</p>'+
    (game.feedback?'<p class="hint retry">'+(game.feedback.gift&&game.feedback.box?'Check both pictures.':game.feedback.gift?'Find the matching gift.':'Find the matching box.')+'</p>':'')+
    '<div class="actions handover">'+(picked?picture(picked.gift,'picked-icon',giftLabels[picked.gift]):'')+
    (box?picture('box-'+box,'picked-icon',box+' box'):'')+stepButton('✓','Give','give','',{disabled:!picked||!box})+'</div>';
}

function panel() {
  const stage=game.phase;
  const roundProgress=progress(game.shelf.length/roundSize,game.round,game.round);
  const rushProgress=progress(game.orders.length,game.customer,game.customer+(stage==='served'?1:0));
  const headings={intro:'Open the shop',remember:'Look and remember',stock:'Fill the shelf',order:'Pack the gift',served:'Thank you!',done:'Happy Mother’s Day!'};
  const content={
    intro:()=>'<div class="intro-present">'+picture('box-pink')+picture('ribbon','parcel-bow')+'</div><p>Count the gifts. Fill the shelves. Help each customer.</p><div class="actions">'+stepButton('▶','Play','start')+'</div>',
    remember:()=>roundProgress+memory(),stock:()=>roundProgress+stocking(),order:()=>rushProgress+orderPanel(),
    served:()=>rushProgress+'<div class="done-parcel">'+picture('box-'+order().colour)+picture('ribbon','parcel-bow')+'</div><div class="actions">'+stepButton('✓',game.customer+1===game.orders.length?'Finish':'Next customer','next')+'</div>',
    done:()=>'<div class="celebration">'+colours.slice(0,3).map(colour=>picture('box-'+colour)).join('')+'</div><p>'+game.orders.length+' happy customers</p><div class="actions">'+stepButton('↻','Play again','replay')+'</div>'
  };
  return '<section class="panel '+stage+'-panel" aria-labelledby="phase-title"><h2 id="phase-title" tabindex="-1">'+headings[stage]+'</h2>'+content[stage]()+'</section>';
}

function render(moveFocus=false) {
  const previous=document.activeElement?.dataset;
  app.innerHTML='<div class="shell"><header class="masthead"><div class="brand">'+picture('flower','logo')+
    '<h1>Mum’s Gift Shop</h1></div><div class="masthead-end"><span lang="ru">Надя учит</span>'+
    (game.phase==='intro'?'':button('↻','restart','',{kind:'restart',label:'Start again'}))+'</div></header><main class="layout">'+scene(moveFocus&&game.phase==='order')+panel()+'</main></div>';
  if(moveFocus) document.getElementById('phase-title').focus({preventScroll:true});
  else if(previous?.action) {
    [...app.querySelectorAll('button')].find(node=>node.dataset.action===previous.action&&node.dataset.value===previous.value)?.focus({preventScroll:true});
  }
}

function enter(phase) {
  stopOrderAudio();
  game.phase=phase;
  game.feedback=null;
  game.traySlot=null;
  render(true);
  if(phase==='order') playOrderAudio();
  if(matchMedia('(max-width: 670px)').matches) window.scrollTo(0,0);
}

function checkStock() {
  const wrong=roundSlots().filter(index=>game.shelf[index].count!==game.shelf[index].target);
  if(wrong.length) {
    game.feedback={slots:wrong};
    announce('Try counting that row again.');
    render();
    return;
  }
  game.round++;
  game.placements=[];
  announce('The shelf is ready.');
  enter(game.round*roundSize===game.shelf.length?'order':'remember');
}

function placeGift(source,target) {
  if(game.phase!=='stock'||!roundSlots().includes(source)||!roundSlots().includes(target)) return;
  const item=game.shelf[target];
  if(source!==target||item.count===maxCount) {
    game.feedback={slots:[target]};
    announce(source===target?'This shelf is full.':'Choose the shelf for this gift.');
  } else {
    item.count++;
    game.placements.push(target);
    game.feedback=null;
    announce(item.count+' '+giftLabels[item.gift]+' on the shelf.');
  }
  game.traySlot=null;
  render();
}

function giveGift() {
  const requested=order();
  const gift=game.chosenGift!==requested.slot;
  const box=game.chosenBox!==requested.colour;
  if(gift||box) {
    game.feedback={gift,box};
    announce('Check the customer’s order.');
    render();
    return;
  }
  game.shelf[requested.slot].count--;
  announce('The customer got their gift.');
  enter('served');
}

let drag=null;
let suppressPlacementClickUntil=0;

app.addEventListener('pointerdown',event=>{
  const source=event.target.closest('[data-drag-slot]');
  if(!source||drag||event.button!==0) return;
  drag={id:event.pointerId,slot:Number(source.dataset.dragSlot),x:event.clientX,y:event.clientY,ghost:null,over:null};
  try {source.setPointerCapture(event.pointerId);} catch { /* Pointer may already have ended. */ }
});

function shelfUnderPointer(event) {
  return document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-drop-slot]')??null;
}

app.addEventListener('pointermove',event=>{
  if(!drag||drag.id!==event.pointerId) return;
  if(!drag.ghost) {
    if(Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<6) return;
    drag.ghost=document.createElement('img');
    drag.ghost.src=ART[game.shelf[drag.slot].gift];
    drag.ghost.alt='';
    drag.ghost.className='drag-ghost';
    document.body.append(drag.ghost);
  }
  drag.ghost.style.left=event.clientX+'px';
  drag.ghost.style.top=event.clientY+'px';
  const over=shelfUnderPointer(event);
  if(over!==drag.over) {
    drag.over?.classList.remove('drag-over');
    over?.classList.add('drag-over');
    drag.over=over;
  }
});

function endDrag(event) {
  if(!drag||drag.id!==event.pointerId) return;
  const {ghost,slot,over}=drag;
  drag=null;
  over?.classList.remove('drag-over');
  if(!ghost) return;
  ghost.remove();
  if(event.type!=='pointerup') return;
  const place=shelfUnderPointer(event);
  suppressPlacementClickUntil=performance.now()+160;
  if(place) placeGift(slot,Number(place.dataset.dropSlot));
}

app.addEventListener('pointerup',endDrag);
app.addEventListener('pointercancel',endDrag);
app.addEventListener('lostpointercapture',endDrag);

app.addEventListener('click',event=>{
  const control=event.target.closest('button[data-action]');
  if(!control||control.disabled) return;
  const {action,value}=control.dataset;
  if(event.detail&&['tray','place'].includes(action)&&performance.now()<suppressPlacementClickUntil) return;
  switch(action) {
    case 'start': enter('remember');return;
    case 'ready': enter('stock');return;
    case 'look': enter('remember');return;
    case 'check': checkStock();return;
    case 'tray': game.traySlot=game.traySlot===Number(value)?null:Number(value);game.feedback=null;break;
    case 'place': if(game.traySlot!==null) placeGift(game.traySlot,Number(value));return;
    case 'undo': game.shelf[game.placements.pop()].count--;game.feedback=null;break;
    case 'gift': game.chosenGift=Number(value);game.feedback=null;break;
    case 'box': game.chosenBox=value;game.feedback=null;break;
    case 'listen': playOrderAudio();return;
    case 'give': giveGift();return;
    case 'next':
      game.customer++;
      game.chosenGift=null;game.chosenBox=null;
      enter(game.customer===game.orders.length?'done':'order');return;
    case 'replay': game=createShift();enter('remember');return;
    case 'restart': stopOrderAudio();restartDialog.returnValue='';restartDialog.showModal();return;
    default:return;
  }
  render();
});

restartDialog.addEventListener('close',()=>{
  if(restartDialog.returnValue!=='restart') return;
  game=createShift();
  enter('intro');
});

render();
