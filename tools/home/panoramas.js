// Takes the panorama pictures for the home page from the panorama pages themselves, so run it again whenever a drawing changes.
//   python3 -m http.server 8123        (from the repo root)
//   NODE_PATH=$(npm root -g) node tools/home/panoramas.js        (needs Playwright, and Python with Pillow)
const {chromium}=require('playwright'),{execFileSync}=require('child_process'),path=require('path'),os=require('os');
const base=process.env.SITE||'http://localhost:8123',img=path.join(__dirname,'../../img');
// name, page, width and height in CSS pixels, pixel density, how far up from the bottom of the drawing to stop, names and ruler
const shots=[
  ['panorama-wide','panorama/?bearing=286&span=96',1600,0,2,0,true],
  ['panorama-phone','panorama/?bearing=311&span=40',390,0,3,0,true],
  ['panorama-city-park','panorama/?bearing=311&span=30&names=false',840,378,2,70,false],
  ['panorama-museum','panorama/museum/?bearing=266&span=30&names=false',840,378,2,52,false],
  ['panorama-breckenridge','panorama/breckenridge/?bearing=257&span=60&names=false',840,378,2,46,false],
  ['panorama-acadia','panorama/acadia/?bearing=354&span=60&names=false&scale=relief',840,378,2,125,false],
  ['panorama-glasgow','panorama/glasgow/?bearing=2&span=50&names=false',840,378,2,60,false],
];
const only=process.argv.slice(2);
(async()=>{
  const b=await chromium.launch();
  await Promise.all(shots.filter(s=>!only.length||only.includes(s[0])).map(async([name,url,w,h,dpr,lift,full])=>{
    const p=await b.newPage({viewport:{width:w,height:900},deviceScaleFactor:dpr});
    await p.goto(`${base}/${url}`);
    await p.addStyleTag({content:`html,body{background:none!important}${full?'':'.ruler,.ground{display:none!important}'}`});
    await p.waitForLoadState('networkidle');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(1500);
    const r=await p.evaluate(()=>{const e=document.getElementById('range').getBoundingClientRect();return{y:e.top+scrollY,h:e.height}});
    const tall=h||r.h,png=path.join(os.tmpdir(),name+'.png');
    await p.screenshot({path:png,fullPage:true,omitBackground:true,clip:{x:0,y:r.y+r.h-lift-tall,width:w,height:tall}});
    execFileSync('python3',['-c','import sys;from PIL import Image;i=Image.open(sys.argv[1]);i.save(sys.argv[2],quality=84,method=6,exact=False);print(sys.argv[2],i.size)',png,path.join(img,name+'.webp')],{stdio:'inherit'});
    await p.close();
  }));
  await b.close();
})();
