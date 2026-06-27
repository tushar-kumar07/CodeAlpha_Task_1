require('dotenv').config();
const bcrypt = require('bcryptjs');
const { v4: uuid } = require('uuid');
const { run, get } = require('../models/db');

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function seed() {
  await sleep(600); // wait for DB init
  console.log('🌱 Seeding database…');

  await run('DELETE FROM notifications');
  await run('DELETE FROM comments');
  await run('DELETE FROM tasks');
  await run('DELETE FROM columns');
  await run('DELETE FROM project_members');
  await run('DELETE FROM projects');
  await run('DELETE FROM otp_codes');
  await run('DELETE FROM users');

  const hash = await bcrypt.hash('demo1234', 12);

  const users = [
    { id: uuid(), name: 'Alex Chen',    email: 'alex@projectflow.io',   color: 0 },
    { id: uuid(), name: 'Maria Santos', email: 'maria@projectflow.io',  color: 1 },
    { id: uuid(), name: 'Jordan Kim',   email: 'jordan@projectflow.io', color: 2 },
    { id: uuid(), name: 'Sam Rivera',   email: 'sam@projectflow.io',    color: 3 },
  ];

  for (const u of users) {
    await run('INSERT INTO users (id,name,email,password,avatar_color,verified) VALUES (?,?,?,?,?,1)',
      [u.id, u.name, u.email, hash, u.color]);
  }

  const projects = [
    { id: uuid(), name: 'Website Redesign', color: '#4f46e5', desc: 'Full company website overhaul', owner: 0, members: [0,1,2] },
    { id: uuid(), name: 'Mobile App v2',    color: '#7c3aed', desc: 'Next version of the mobile app', owner: 0, members: [0,3] },
    { id: uuid(), name: 'API Integration',  color: '#059669', desc: 'Third-party API integrations',   owner: 1, members: [1,2,3] },
  ];

  const colDefs = [
    [['Backlog','#888888'],['In Progress','#4f46e5'],['Review','#d97706'],['Done','#059669']],
    [['Backlog','#888888'],['In Progress','#7c3aed'],['Done','#059669']],
    [['To Do','#888888'],['In Progress','#059669'],['Done','#059669']],
  ];

  const allCols = [];
  for (let pi = 0; pi < projects.length; pi++) {
    const p = projects[pi];
    await run('INSERT INTO projects (id,name,description,color,owner_id) VALUES (?,?,?,?,?)',
      [p.id, p.name, p.desc, p.color, users[p.owner].id]);
    for (const mi of p.members) {
      await run('INSERT INTO project_members (project_id,user_id,role) VALUES (?,?,?)',
        [p.id, users[mi].id, mi === p.owner ? 'owner' : 'member']);
    }
    const cols = [];
    for (let ci = 0; ci < colDefs[pi].length; ci++) {
      const [name, color] = colDefs[pi][ci];
      const cid = uuid();
      await run('INSERT INTO columns (id,name,color,position,project_id) VALUES (?,?,?,?,?)',
        [cid, name, color, ci, p.id]);
      cols.push({ id: cid, name });
    }
    allCols.push(cols);
  }

  const [c0, c1, c2] = allCols;
  const tasks = [
    { title:'Redesign homepage hero', desc:'Compelling hero with animations and CTAs.', pi:0, ci:1, ai:1, prio:'high',   tags:['design','frontend'], due:'2026-07-10' },
    { title:'Navigation component',   desc:'Mobile-first nav with drawer and search.',   pi:0, ci:1, ai:2, prio:'medium', tags:['frontend'],           due:'2026-07-05' },
    { title:'Color system audit',     desc:'Document color tokens and inconsistencies.', pi:0, ci:2, ai:0, prio:'low',    tags:['design'],             due:'2026-06-30' },
    { title:'SEO & Open Graph tags',  desc:'Proper meta tags and structured data.',      pi:0, ci:0, ai:1, prio:'medium', tags:['seo'],                due:'2026-07-15' },
    { title:'Performance pass',       desc:'Achieve 90+ Lighthouse on all pages.',       pi:0, ci:0, ai:0, prio:'high',   tags:['performance'],        due:'2026-07-08' },
    { title:'Old site archival',      desc:'Archive and update DNS records.',            pi:0, ci:3, ai:2, prio:'low',    tags:['ops'],                due:'2026-06-20' },
    { title:'Auth flow screens',      desc:'Login, signup, forgot password screens.',    pi:1, ci:1, ai:0, prio:'high',   tags:['mobile','auth'],      due:'2026-07-12' },
    { title:'Push notifications',     desc:'FCM push for iOS and Android.',              pi:1, ci:0, ai:3, prio:'medium', tags:['mobile'],             due:'2026-07-20' },
    { title:'Analytics dashboard',    desc:'In-app analytics with key metrics.',         pi:1, ci:2, ai:0, prio:'low',    tags:['mobile','analytics'], due:'2026-06-25' },
    { title:'Stripe webhooks',        desc:'Subscription lifecycle event handling.',     pi:2, ci:1, ai:1, prio:'high',   tags:['backend','payments'], due:'2026-07-02' },
    { title:'Slack integration',      desc:'Slash commands and interactive messages.',   pi:2, ci:0, ai:3, prio:'medium', tags:['integration'],        due:'2026-07-25' },
    { title:'OAuth providers',        desc:'Google and GitHub OAuth login.',             pi:2, ci:2, ai:2, prio:'high',   tags:['auth','backend'],     due:'2026-06-28' },
  ];

  const colArrays = [c0, c1, c2];
  const taskIds = [];
  for (let i = 0; i < tasks.length; i++) {
    const td = tasks[i];
    const tid = uuid();
    const cols = colArrays[td.pi];
    await run(
      `INSERT INTO tasks (id,title,description,priority,tags,due_date,position,column_id,project_id,assignee_id,creator_id)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [tid, td.title, td.desc, td.prio, JSON.stringify(td.tags), td.due, i,
       cols[td.ci].id, projects[td.pi].id, users[td.ai].id, users[projects[td.pi].owner].id]);
    taskIds.push(tid);
  }

  const comments = [
    { ti:0, ui:0, text:'Wireframes are ready — starting on visual design now.' },
    { ti:0, ui:2, text:'Should we include a video background option for the hero?' },
    { ti:1, ui:1, text:'Checking accessibility requirements before writing markup.' },
    { ti:6, ui:3, text:'Biometric auth (Face ID / fingerprint) should be in scope.' },
    { ti:6, ui:0, text:'Agreed — adding it to the requirements doc now.' },
    { ti:9, ui:1, text:'Stripe test mode configured. Moving to production keys next.' },
  ];

  for (const cm of comments) {
    await run('INSERT INTO comments (id,text,task_id,user_id) VALUES (?,?,?,?)',
      [uuid(), cm.text, taskIds[cm.ti], users[cm.ui].id]);
  }

  console.log('\n✅ Seed complete! Demo accounts (password: demo1234):');
  users.forEach(u => console.log(`   ${u.email}`));
  console.log('');
  process.exit(0);
}

seed().catch(e => { console.error(e); process.exit(1); });
