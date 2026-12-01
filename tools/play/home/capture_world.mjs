// Pictures and the one-take clip for the /play page, taken from the open world itself: node
// tools/play/home/capture_world.mjs <outDir> [names], with the dev server on port 3140. It draws on
// the processor (slow), so it never touches the GPU. Hero pictures are also saved without their
// sky. The clip's frames land in <outDir>/clip at 20 per second.

import { launch, SLUG, sleep } from "../../../docs/play/lighthouse/scripts/common.mjs";
import { mkdirSync } from "node:fs";
const out=process.argv[2]; mkdirSync(out,{recursive:true});
const only=process.argv[3]?process.argv[3].split(","):null;
const br=await launch(["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]);
const page=await br.newPage();
await page.setViewport({width:1920,height:1080});
await page.setRequestInterception(true);
page.on("request",r=>r.url().includes("/api/play/")?r.respond({status:200,contentType:"application/json",body:'{"ok":false}'}):r.continue());
page.on("pageerror",e=>console.log("ERR",String(e).slice(0,200)));
await page.evaluateOnNewDocument(()=>{try{localStorage.clear();localStorage.setItem("epocheye-play:world:quality","high");}catch{}});
await page.goto(`http://localhost:3140/play/${SLUG}/world?debug=1`,{waitUntil:"domcontentloaded",timeout:900000});
await page.waitForSelector(".w-title .w-btn",{timeout:900000});
await page.evaluate(()=>[...document.querySelectorAll(".w-title .w-btn")].find(b=>b.innerText==="Play muted").click());
await page.waitForFunction(()=>window.__playWorld?.ready&&window.__playWorld.kcc,{timeout:900000,polling:200});
for(let i=0;i<12&&(await page.$(".w-mission"));i++){await page.evaluate(()=>document.querySelector(".w-mission")?.click());await sleep(1000);}
await page.waitForFunction(()=>window.__playWorld.streamer.open,{timeout:900000,polling:250});
await page.evaluate(()=>{const st=document.createElement("style");st.textContent="body *:not(canvas){visibility:hidden!important} canvas{visibility:visible!important} .w-root canvas.w-minimap,[class*=minimap],[class*=map] canvas{display:none!important} .w-root,.w-root *{animation:none!important}";document.head.append(st);});
await page.evaluate(()=>{const rt=window.__playWorld;rt.setObjective({id:"x",kind:"goto",at:[0,0],radius:0},null);rt._arrived=true;window.__cam=null;
 const o=rt._stepCamera.bind(rt);rt._stepCamera=(dt,c)=>{window.__n=(window.__n||0)+1;window.__onTick?.();const k=window.__cam;if(!k)return o(dt,c);c.position.set(k.p[0],k.abs?k.p[2]:rt.groundAt(k.p[0],-k.p[1])+k.p[2],-k.p[1]);c.lookAt(k.t[0],k.t[2],-k.t[1]);c.fov=k.f||50;c.updateProjectionMatrix();};
 console.log("restored",JSON.stringify([...(rt.restored||[])]));});

await page.evaluate(()=>{const rt=window.__playWorld;rt.setObjective(null,null);rt._stepPeople0=rt._stepPeople.bind(rt);let q=0;rt._stepPeople=(dt)=>{rt._stepPeople0(dt);if(window.__clear)for(const a of rt.people){const x=a.group.position.x,y=-a.group.position.z;if(Math.hypot(x-window.__clear[0],y-window.__clear[1])<window.__clear[2])a.group.visible=false;}};});
const SH=[
 ["hero_wide","past",[-5,-19],[0,0],[1.6,-26.5,1.05],[-0.5,0,9.6],60,1,[2400,1350]],
 ["hero_wide2","past",[6,-18],[-2,0],[12,-24.5,0.9],[-3,0,9.4],60,1,[2400,1350]],
 ["hero_tall","past",[1,-21],[-1,0],[4,-28,1.2],[-2,0,9],76,1,[1080,1920]],
 ["hero_tall2","past",[7,-17],[-2,0],[14,-24,1.0],[3,0,9],78,1,[1080,1920]],
 ["m1","past",[-9,-8.5],[-12.5,-6.5],[-6.4,-13,1.5],[-12,-5,2.1],46,1],
 ["m2","past",[-27,-19],[-18,-6],[-31,-24,1.2],[-12,-4,4.2],46,1],
 ["m3","past",[-4,-11.5],[0,0],[-6.2,-15,1.5],[3,0,3.6],60,1],
 ["m4","1831",[1,-9],[4,-6],[-1.4,-13.6,1.6],[4,-2,2.8],56,1],
 ["cart","past",[-34.5,35],[-31,37],[-37,41.5,1.2],[-29,35,2.1],46,1],
 ["fort","past",[296,56],[250,66],[306,52,1.6],[250,62,7],48,1],
 ["horse","past",[300,58],[262,48],[308.5,27,1.2],[262,58,5],50,1],
 ["m0","today",[1.4,-30],[0,0],[4.6,-35.5,1.2],[-3,0,6],50,1],
];
import("node:fs");
for(const [n,era,pl,face,p,t,f,res,vp] of SH){ await page.setViewport(vp?{width:vp[0],height:vp[1]}:{width:1440,height:1080});await page.evaluate((c)=>{window.__clear=c},n.startsWith("hero")?[4,-24,16]:null); if(only&&!only.includes(n))continue;
 await page.evaluate((era,q)=>{const rt=window.__playWorld;if(rt.riding)rt.dismount();const past=era==="past";rt.setEra(past?rt.pastEra:era);rt.teleport(q);},era,pl);
 try{await page.waitForFunction(q=>window.__playWorld.streamer.isReady(q[0],q[1]),{timeout:300000,polling:200},pl);}catch{console.log("notready",n)}
 await page.evaluate((q,fc,c,res)=>{const rt=window.__playWorld;rt.teleport(q);const y=Math.atan2(-(fc[0]-q[0]),fc[1]-q[1]);rt.yaw=y;rt.facing=y;if(rt.player)rt.player.rotation.y=y+Math.PI;rt.setResolved(["stone","mud","teak"],true);window.__cam=c;},pl,face,{p,t,f},res);
 await page.evaluate(()=>new Promise(r=>{const n0=window.__n||0;const t=setInterval(()=>{if((window.__n||0)-n0>14){clearInterval(t);r();}},100);}));
 await page.screenshot({path:`${out}/${n}.png`}); 
 if(n.startsWith("hero")){ const info=await page.evaluate(()=>{let r=window.__playWorld.player;while(r.parent)r=r.parent;window.__root=r;window.__sky=[];r.traverse(o=>{if(o.isMesh&&(o.material?.side===1||/sky/i.test(o.name)))window.__sky.push(o);});window.__bg=r.background;window.__sky.forEach(o=>o.visible=false);r.background=null;document.documentElement.style.background="transparent";return window.__sky.map(o=>o.name+"|"+o.material.type+"|"+o.visible);});
 console.log("sky",JSON.stringify(info)); await page.addStyleTag({content:"html,body,body *{background:transparent!important}"}); await sleep(5000);
 await page.screenshot({path:`${out}/${n}_fg.png`,omitBackground:true});
 await page.evaluate(()=>{window.__sky.forEach(o=>o.visible=true);window.__root.background=window.__bg;}); }
 console.log("shot",n);
}

// the one-take clip: today, the shift to 1791, the palace restored
await page.setViewport({width:1280,height:720});
await page.evaluate(()=>{const rt=window.__playWorld;window.__clear=[0,-22,14];document.documentElement.style.background="#000";rt.setEra("today");rt.setResolved([],true);rt.uniforms.uResolveY.value=0;rt.teleport([-3,-21]);const y=Math.atan2(-3,21);rt.yaw=0;rt.facing=0;rt.player.rotation.y=Math.PI;
 window.__k=0;window.__onTick=()=>{const k=Math.min(1,window.__k++/300);window.__cam={p:[2-k*3,-29+k*5,1.5+k*0.2],t:[0,0,5],f:50};};window.__cam={p:[2,-29,1.5],t:[0,0,5],f:50};});
await sleep(2500);
const cdp=await page.createCDPSession();const fr=[];const fs=await import("node:fs");fs.mkdirSync(out+"/clip",{recursive:true});
cdp.on("Page.screencastFrame",async f=>{fs.writeFileSync(`${out}/clip/${String(fr.length).padStart(4,"0")}.jpg`,Buffer.from(f.data,"base64"));fr.push(f.metadata.timestamp);cdp.send("Page.screencastFrameAck",{sessionId:f.sessionId});});
await cdp.send("Page.startScreencast",{format:"jpeg",quality:92,everyNthFrame:1});
await page.evaluate(()=>{window.__k0=window.__k});await page.waitForFunction(()=>window.__k-window.__k0>18,{timeout:300000});
await page.evaluate(()=>{const rt=window.__playWorld;window.__done=0;rt.shiftEra(rt.pastEra,()=>{const a=window.__k;const t=setInterval(()=>{if(window.__k-a>14){clearInterval(t);rt.restore(["stone","mud","teak"],()=>{window.__end=window.__k;});}},50);});});
await page.waitForFunction(()=>window.__end&&window.__k-window.__end>34,{timeout:1500000,polling:500});
await cdp.send("Page.stopScreencast");
console.log("frames",fr.length,(fr.at(-1)-fr[0]).toFixed(1));
await br.close();
