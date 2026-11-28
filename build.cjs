const fs = require('node:fs');
const path = require('node:path');

const target = process.argv[2];
if (!target) throw new Error('Usage: node build.cjs OUTPUT_HTML');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const customers = ['yellow','wave','blue','pink','football','reader','camera','skater','baker','explorer'];
const gifts = ['flower','flower-pink','flower-yellow','book','book-purple','book-red','book-green','bike','card','card-pink','card-blue','teddy_bear','cake','bag','ball'];
const colours = ['pink','blue','yellow','green','purple','red'];
const files = {
  shop: 'art/shop.webp',
  ribbon: '../mymum_assets_inspect/packaging/ribbon.png',
  ...Object.fromEntries(customers.map(id=>['kid-'+id,'art/'+id+'.webp'])),
  ...Object.fromEntries(gifts.map(id=>[id,'../mum-redraw/preschool/'+id+'.png'])),
  ...Object.fromEntries(colours.map(id=>['box-'+id,'art/box-'+id+'.png']))
};
const assets = Object.fromEntries(Object.entries(files).map(([key,file])=>{
  const bytes = fs.readFileSync(path.join(__dirname,file));
  return [key,'data:image/'+path.extname(file).slice(1)+';base64,'+bytes.toString('base64')];
}));
const voice = JSON.parse(read('voice/orders.json')).map(({gift,colour,file})=>({gift,colour,
  src:'data:audio/mpeg;base64,'+fs.readFileSync(path.join(__dirname,'voice',file)).toString('base64')}));
const script = read('game.js')+(process.argv.includes('--test')?'\n'+read('check.browser.js'):'');
const html = read('page.html').replace('/*__STYLE__*/',()=>read('style.css'))
  .replace('/*__ASSETS__*/',()=>'const ART='+JSON.stringify(assets)+';\nconst VOICE_ORDERS='+JSON.stringify(voice)+';')
  .replace('/*__GAME__*/',()=>script);
fs.mkdirSync(path.dirname(path.resolve(target)),{recursive:true});
fs.writeFileSync(target,html);
console.log('Built '+target+' with '+Object.keys(assets).length+' illustrations and '+voice.length+' voice clips embedded ('+Buffer.byteLength(html)+' bytes).');
