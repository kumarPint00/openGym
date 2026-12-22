/* Real browser synthetic accounts on disposable loopback server only. */
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=process.env.VITAL_QA_URL||'http://127.0.0.1:4487/';
assert.match(url,/^http:\/\/127\.0\.0\.1:\d+\/$/);
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});try{
 const names=['Alpha','Bravo','Charlie'].map(x=>x+' QA '+Date.now());const pages=[];
 for(const name of names){const ctx=await browser.newContext({viewport:{width:390,height:900},serviceWorkers:'block'});
 await ctx.addInitScript(()=>localStorage.setItem('gym_tour_v1','{"offered":1,"done":1}'));
 const r=await ctx.request.post(url+'api/register/password',{data:{name,password:'qa-social-synthetic-4321!'}});assert(r.ok(),await r.text());
 const p=await ctx.newPage();pages.push(p);await p.bringToFront();await p.goto(url+'#/you');await p.getByRole('link',{name:/Social community/}).click();
 await p.getByRole('button',{name:'Create private social profile'}).click();await p.getByRole('button',{name:'Profile',exact:true}).click();await p.getByLabel('Visibility').selectOption('public');await p.getByRole('button',{name:'Save profile visibility'}).click();
 await p.getByRole('button',{name:'People',exact:true}).click();
 }
 const [a,b,c]=pages;
 const go=async(p,tab)=>{await p.bringToFront();await p.reload();await p.getByRole('button',{name:tab,exact:true}).click()};
 const directory=(p)=>p.locator('section.card').filter({has:p.getByRole('heading',{name:'Public profiles on your server'})});
 for(const [p,others] of [[a,[names[1],names[2]]],[b,[names[0]]],[c,[names[0]]]]){await go(p,'People');for(const other of others){await directory(p).locator('article').filter({hasText:other}).getByRole('button',{name:'Follow',exact:true}).click();}}
 await go(a,'Feed');await a.getByLabel('Caption').fill('Synthetic feed QA');await a.getByRole('button',{name:'Confirm publish snapshot'}).click();
 await a.getByText('Synthetic feed QA',{exact:true}).waitFor();await go(b,'Feed');await b.getByText('Synthetic feed QA',{exact:true}).waitFor();
 await go(a,'Messages');await a.getByLabel('Message contact').selectOption({label:names[1]});await a.getByLabel('Message text').fill('Synthetic private QA');await a.getByRole('button',{name:'Send private message'}).click();
 await a.getByText('Synthetic private QA',{exact:true}).waitFor();await go(b,'Messages');await b.getByLabel('Message contact').selectOption({label:names[0]});await b.getByText('Synthetic private QA',{exact:true}).waitFor();
 await go(a,'Live rooms');await a.getByLabel('Group title').fill('Synthetic Group');await a.getByRole('button',{name:'Create room'}).click();await a.getByRole('button',{name:'Invite '+names[1],exact:true}).click();await a.getByRole('button',{name:'Invite '+names[2],exact:true}).click();
 for(const p of [b,c]){await go(p,'Live rooms');await p.getByRole('button',{name:'Accept group invitation'}).click();await p.getByRole('button',{name:'Nice work!',exact:true}).click();}
 await go(a,'Live rooms');await a.getByText(names[2]+' · Joined',{exact:false}).waitFor();
 await go(a,'Challenges');await a.getByLabel('Group title').fill('Synthetic Challenge');await a.getByLabel('Duration in calendar days').fill('14');await a.getByLabel('Training-days goal').fill('5');await a.getByRole('button',{name:'Create challenge'}).click();await a.getByRole('button',{name:'Invite '+names[1],exact:true}).click();
 await go(b,'Challenges');await b.getByRole('button',{name:'Accept group invitation'}).click();await b.getByRole('button',{name:'Confirm share 0 training days'}).click();await go(a,'Challenges');await a.getByText(/#1.*Bravo.*: 0/).waitFor();
 await go(b,'People');await directory(b).locator('article').filter({hasText:names[0]}).getByRole('button',{name:'Block',exact:true}).click();
 await b.getByRole('button',{name:'Unblock'}).waitFor();await go(b,'Live rooms');assert.equal(await b.getByRole('heading',{name:'Synthetic Group'}).count(),0);await go(b,'Feed');assert.equal(await b.getByText('Synthetic feed QA',{exact:true}).count(),0);
 await go(a,'Messages');assert.equal(await a.getByLabel('Message contact').locator('option').filter({hasText:names[1]}).count(),0);
 console.log('Mobile browser: 3 real accounts, opt-in, follows, feed, direct messages, room, challenge, block: PASS');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
