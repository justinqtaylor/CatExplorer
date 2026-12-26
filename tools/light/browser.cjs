// Opens the game in a hidden Chrome. Needs puppeteer-core (npm install puppeteer-core in any folder, NODE_PATH pointing to its node_modules)
const p=require('puppeteer-core');const chrome=process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe';
exports.open=async(path,{w=900,h=600,timeout=120000,url})=>{
 const b=await p.launch({executablePath:chrome,headless:'new',args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']}),g=await b.newPage();await g.setViewport({width:w,height:h});
 // It must never take hold of the real mouse
 await g.evaluateOnNewDocument(()=>{Element.prototype.requestPointerLock=()=>Promise.resolve()});g.on('pageerror',e=>console.log('PAGE',e.message));
 await g.goto(url+path);await g.waitForFunction('window.ready&&window.game',{timeout});return{b,g}};
