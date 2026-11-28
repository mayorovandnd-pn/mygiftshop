async function runChecks() {
  const mode=location.hash;
  const output=document.createElement('pre');
  output.id='qa-result';
  document.body.append(output);
  const assert=(condition,message)=>{if(!condition) throw new Error(message);};
  const control=(action,value)=>[...app.querySelectorAll('[data-action="'+action+'"]')].find(node=>value===undefined||node.dataset.value===String(value));
  const pick=(action,value)=>{
    const node=control(action,value);
    assert(node&&!node.disabled,'Control unavailable: '+action+' '+(value??''));
    node.click();
  };
  const dragToShelf=(source,target,pointerType='mouse',cancel=false)=>{
    const start=control('tray',source).getBoundingClientRect();
    const finish=control('place',target).getBoundingClientRect();
    const event=(type,rect)=>new PointerEvent(type,{bubbles:true,pointerId:91,pointerType,button:0,
      clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2});
    control('tray',source).dispatchEvent(event('pointerdown',start));
    app.dispatchEvent(event('pointermove',finish));
    assert(!!document.querySelector('.drag-ghost'),'Dragged gift did not follow the pointer');
    app.dispatchEvent(event(cancel?'pointercancel':'pointerup',finish));
    assert(!document.querySelector('.drag-ghost'),'Drag image remained after dropping');
  };
  const tapPlace=slot=>{pick('tray',slot);pick('place',slot);};
  const finishRound=()=>{
    pick('ready');
    while(game.placements.length) pick('undo');
    for(const slot of roundSlots()) for(let i=0;i<game.shelf[slot].target;i++) tapPlace(slot);
    pick('check');
  };
  try {
    if(!mode.startsWith('#qa')) return;
    if(mode==='#qa-intro') return;
    const sample=['ball','card','book','bike','flower-pink','bag','teddy_bear','cake'];
    game.shelf.forEach((slot,index)=>{slot.gift=sample[index];slot.target=[3,2,1,4,3,2,5,1][index];});
    game.orders[0].kid='wave';
    assert(game.orders.every((item,index)=>item.src===VOICE_ORDERS[index].src&&item.colour===VOICE_ORDERS[index].colour&&
      giftGroups[item.slot].includes(VOICE_ORDERS[index].gift)),'The voice clips do not match the requests');
    pick('start');
    assert(game.phase==='remember'&&app.querySelectorAll('.scene .shelf-gifts img').length===5,'Gifts are missing from the memory shelves');
    if(mode==='#qa-memory') return;
    pick('ready');
    assert(game.phase==='stock'&&app.querySelectorAll('.shelf-drop img:not(.ghost)').length===0&&control('check').disabled,'Memory answer should be hidden');
    dragToShelf(0,1);
    assert(game.shelf[1].count===0,'A different gift was placed on the shelf');
    dragToShelf(0,0,'mouse',true);
    assert(game.shelf[0].count===0,'Cancelled drag placed a gift');
    dragToShelf(0,0);dragToShelf(1,1,'touch');
    assert(game.shelf[0].count===1&&game.shelf[1].count===1,'Dragging did not place exactly one gift');
    pick('undo');assert(game.shelf[1].count===0,'Undo removed the wrong gift');
    tapPlace(0);tapPlace(0);tapPlace(0);tapPlace(1);tapPlace(1);
    assert(app.querySelectorAll('.shelf-drop img:not(.ghost)').length===6,'Shelf counts were not updated');
    if(mode==='#qa-stock') return;
    pick('check');
    assert(game.phase==='stock'&&game.feedback.slots.join(',')==='0','Incorrect stocking was accepted');
    pick('look');
    assert(game.phase==='remember'&&game.shelf[0].count===4,'Looking again discarded the current layout');
    while(game.phase==='remember') finishRound();
    assert(game.phase==='order'&&game.shelf.every(item=>item.count===item.target),'Shop opened before stocking was correct');
    assert([...app.querySelectorAll('.order-bubble img')].map(image=>image.alt).join(',')==='cake,green box','Incorrect request in order bubble');
    assert(app.querySelectorAll('.scene .box-choice').length===6&&!app.querySelector('.panel .box-choice'),'Boxes must be in the store');
    if(mode==='#qa-order') return;
    if(mode==='#qa-audio') {
      await orderAudio.play();
      assert(!orderAudio.paused&&orderAudio.duration>2,'Browser did not play the first spoken order');
      const context=new OfflineAudioContext(1,1,16000);
      for(const {gift,src} of VOICE_ORDERS) {
        const bytes=Uint8Array.from(atob(src.split(',')[1]),char=>char.charCodeAt(0));
        const buffer=await context.decodeAudioData(bytes.buffer);
        assert(buffer.duration>2&&buffer.duration<4&&buffer.getChannelData(0).some(value=>Math.abs(value)>.1),'Broken or silent voice clip: '+gift);
      }
      stopOrderAudio();
      output.textContent='PASS native audio playback and decoded audible content in all five clips';
      return;
    }
    const firstAudio=orderAudio;
    assert(firstAudio?.src===order().src,'First order did not start its audio');
    pick('listen');assert(orderAudio!==firstAudio&&orderAudio.src===order().src&&firstAudio.paused,'Replay did not restart just this order');
    pick('gift','0');pick('box','pink');pick('give');
    assert(game.phase==='order'&&game.feedback.gift&&game.feedback.box&&game.shelf[7].count===1,'Incorrect order removed stock');
    pick('gift','7');pick('give');
    assert(!game.feedback.gift&&game.feedback.box,'Correct gift did not pass its own check');
    pick('box','green');pick('give');
    assert(game.phase==='served'&&game.shelf[7].count===0&&!!app.querySelector('.packed-box')&&!orderAudio,'Good order was not packed or audio kept playing');
    if(mode==='#qa-served') return;
    pick('next');
    while(game.phase==='order') {
      const current=order();
      assert(orderAudio?.src===current.src,'The next customer did not get their own audio');
      assert(game.chosenGift===null&&game.chosenBox===null,'Choices carried over to the next customer');
      pick('gift',current.slot);pick('box',current.colour);pick('give');pick('next');
    }
    assert(game.phase==='done'&&game.customer===VOICE_ORDERS.length&&app.querySelector('.done-panel h2').textContent==='Happy Mother’s Day!','Missing finale');
    assert(document.documentElement.scrollWidth<=innerWidth,'Horizontal overflow');
    if(mode==='#qa-finale') return;
    pick('replay');
    assert(game.phase==='remember'&&game.shelf.every(slot=>slot.count===0),'Replay kept previous stock');
    pick('restart');
    const closed=new Promise(resolve=>restartDialog.addEventListener('close',resolve,{once:true}));
    restartDialog.close('restart');
    await closed;
    assert(game.phase==='intro','Restart did not return to the intro');
    await Promise.all(Object.entries(ART).map(async([id,url])=>{
      const image=new Image();
      await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('Image missing: '+id));image.src=url;});
      assert(image.naturalWidth>0,'Image missing: '+id);
    }));
    output.textContent='PASS shelves, dragging, retry, all 5 spoken orders and matching pictures, replay and stop audio, inventory, finale, reset, 33 images, viewport '+innerWidth;
  } catch(error) {output.textContent='FAIL '+error.stack;}
}
void runChecks();
