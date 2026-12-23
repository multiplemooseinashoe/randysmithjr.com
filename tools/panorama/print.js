// node print.js PAGE.html OUT_BASE   -> OUT_BASE.pdf (24 x 8 in, vector) and OUT_BASE.png (7200 x 2400)
const {chromium}=require('playwright'),path=require('path');
(async()=>{
  const[,,page,out]=process.argv,b=await chromium.launch(),p=await b.newPage({viewport:{width:2304,height:768},deviceScaleFactor:3.125});
  await p.goto('file://'+path.resolve(page));await p.evaluate(()=>document.fonts.ready);
  await p.screenshot({path:out+'.png'});
  await p.pdf({path:out+'.pdf',width:'24in',height:'8in',printBackground:true,pageRanges:'1'});
  await b.close();
})();
