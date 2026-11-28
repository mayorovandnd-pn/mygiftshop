const fs=require('node:fs');
const path=require('node:path');
const {setTimeout:delay}=require('node:timers/promises');

(async()=>{
  const profile=process.argv[2];
  if (!profile) throw new Error('Specify an Edge debugging profile');
  const portFile=path.join(profile,'DevToolsActivePort');
  for(let attempt=0;attempt<65&&!fs.existsSync(portFile);attempt++) await delay(100);
  const [port]=fs.readFileSync(portFile,'utf8').trim().split('\n');
  const endpoint='http://127.0.0.1:'+port;
  let page;
  for(let attempt=0;attempt<50&&!page;attempt++) {
    page=(await (await fetch(endpoint+'/json/list')).json()).find(item=>item.type==='page'&&item.url.includes('#qa-audio'));
    if(!page) await delay(100);
  }
  if(!page) throw new Error('The audio check tab did not open');
  const websocket=new WebSocket(page.webSocketDebuggerUrl);
  try {
    await new Promise((resolve,reject)=>{websocket.addEventListener('open',resolve,{once:true});websocket.addEventListener('error',reject,{once:true});});
    for(let id=1;id<=65;id++) {
      const result=await new Promise(resolve=>{
        const receive=event=>{
          const payload=JSON.parse(event.data);
          if(payload.id!==id) return;
          websocket.removeEventListener('message',receive);
          resolve(payload.result?.result?.value);
        };
        websocket.addEventListener('message',receive);
        websocket.send(JSON.stringify({id,method:'Runtime.evaluate',params:{expression:'document.getElementById("qa-result")?.textContent',returnByValue:true}}));
      });
      if(result) {
        if(!result.startsWith('PASS')) throw new Error(result);
        console.log(result);
        return;
      }
      await delay(160);
    }
    throw new Error('The audio check did not finish');
  } finally {websocket.close();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
