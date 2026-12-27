// Takes the home page's two pictures of Little Paper Words, so run it again whenever the reading screen changes.
//   python3 -m http.server 8123        (from the repo root, in another window)
//   NODE_PATH=$(npm root -g) node tools/home/little-paper-words.js        (needs Playwright, and Python with Pillow)
const {chromium}=require('playwright'),{execFileSync}=require('child_process'),path=require('path'),os=require('os');
const base=process.env.SITE||'http://localhost:8123',img=path.join(__dirname,'../../img');
// Two reads into the last pass of the first round, on the sample bag, with "said" up
const bag=['here','like','said','you','they','was','have','the','come','and'],reads=22;
(async()=>{
  const b=await chromium.launch();
  await Promise.all([['little-paper-words',1000,600,1.65],['little-paper-words-small',390,560,2]].map(async([name,width,height,deviceScaleFactor])=>{
    const p=await b.newPage({viewport:{width,height},deviceScaleFactor});
    p.setDefaultTimeout(8000);
    await p.goto(`${base}/little-paper-words/`);
    await p.click('text=Try a sample bag');
    const words=p.locator('input[type=text]:visible, input:not([type]):visible'),n=await words.count();
    for(let i=0;i<10;i++)await words.nth(n-10+i).fill(bag[i]);
    await p.click('text=Save and practice');
    await p.evaluate(()=>{document.querySelector('details.settings').open=true});
    await p.selectOption('#shuffle','keep');
    await p.click('text=Start practice');
    const good=p.locator('button:visible',{hasText:/^Good$/}),count=()=>p.evaluate(()=>document.body.innerText.match(/Pass (\d) of \d · Word (\d+)/)?.slice(1).join());
    for(let i=0;i<reads;i++){
      const want=`${Math.floor((i+1)/10)+1},${(i+1)%10+1}`;
      while(await count()!==want){await good.click({timeout:500}).catch(()=>{});await p.waitForTimeout(120)}
    }
    await p.waitForTimeout(1200);
    const png=path.join(os.tmpdir(),name+'.png');
    await p.screenshot({path:png});
    execFileSync('python3',['-c','import sys;from PIL import Image;i=Image.open(sys.argv[1]).convert("RGB");i.save(sys.argv[2],quality=88,method=6);print(sys.argv[2],i.size)',png,path.join(img,name+'.webp')],{stdio:'inherit'});
  }));
  await b.close();
})();
