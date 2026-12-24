import {useEffect, useRef, useState, type FormEvent} from 'react';
import {ApiError, request} from '@fieldsphere/api-client';
import {ArrowLeft, ChevronRight, Plus, RefreshCw, Send, Inbox, MessageSquareMore, Ticket, Headset, UserRound, Check, Sparkle} from 'lucide-react';
import './support.css';

const base='/support/tickets';
const statuses={open:'Open', in_progress:'In progress', resolved:'Resolved'};
type Status=keyof typeof statuses;
type Row=Record<string,unknown>;
type Ticket={id:string;subject:string;status:Status;updated:string};
const senderLabels={'from-support':'Super Admin',mine:'Company Admin (You)',unknown:'Sender unavailable'};
type Message={body:string;sender:keyof typeof senderLabels;userId?:string;time:string};
type Thread={ticket:Ticket;messages:Message[];company:string;total:number;pages:number};

function row(value:unknown):Row {
  return value && typeof value==='object' && !Array.isArray(value) ? value as Row : {};
}
const indiaTime=new Intl.DateTimeFormat('en-IN',{
  timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short',hour12:true
});
function instant(value:unknown){
  // Laravel returns UTC database timestamps without an offset.
  const raw=String(value).trim();
  const bare=/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d(:\d\d(\.\d+)?)?$/.test(raw);
  return Date.parse(bare?raw.replace(' ','T')+'Z':raw);
}
function date(value:unknown){
  const ms=instant(value);
  return Number.isFinite(ms)?indiaTime.format(ms)+' IST':'';
}
function ticket(value:unknown):Ticket {
  const t=row(value);
  if(!t.id || typeof t.subject!=='string' || !Object.hasOwn(statuses,String(t.status)))
    throw Error('Unexpected ticket data. Please refresh.');
  return {id:String(t.id),subject:t.subject,status:t.status as Status,updated:date(t.updated_at??t.created_at)};
}
function readPage(value:unknown){
  const root=row(value);
  const data=root.data??value;
  const collection=root.tickets??row(data).tickets??data;
  const items=Array.isArray(collection)?collection:row(collection).data;
  if(!Array.isArray(items))throw Error('Unexpected ticket list response.');
  const meta=row(row(collection).meta??row(data).meta??root.meta??(Array.isArray(collection)?root:collection));
  return {items:items.map(ticket),last:Number(meta.last_page)||1};
}
function messageSender(m:Row):Message['sender']{
  if(Number(m.super_admin_id)>0)return 'from-support';
  if(Number(m.user_id)>0||m.event==='opened')return 'mine';
  const sender=row(m.sender);
  const roles=[m.sender_type,m.sender_role,m.sender_label,m.sender_name,m.author_type,m.author_role,
    m.sent_by,m.created_by_type,m.role,m.sender,sender.role,sender.type,row(m.user).role]
    .filter((v):v is string=>typeof v==='string')
    .map(v=>v.toLowerCase().replace(/[^a-z]/g,''));
  const flags=[m.is_super_admin,sender.is_super_admin,m.is_from_super_admin];
  const yes=(v:unknown)=>v===true||v===1||v==='1'||v==='true';
  if(flags.some(yes)||
     roles.some(role=>role.endsWith('superadmin')||role==='platformadmin'||role==='support'))return 'from-support';
  if(yes(m.is_mine)||yes(m.is_own)||Number(m.company_admin_id)>0||
     roles.some(role=>role==='admin'||role.endsWith('companyadmin'))||
     flags.some(v=>v===false||v===0||v==='0'||v==='false'))return 'mine';
  return 'unknown';
}

function chronological(entries:unknown[]){
  const rows=entries.map(row);
  const timestamp=(m:Row)=>instant(m.created_at);
  const dated=rows.every(m=>Number.isFinite(timestamp(m)));
  const numbered=rows.every(m=>Number.isSafeInteger(Number(m.id))&&Number(m.id)>0);
  return rows.sort((a,b)=>{
    const delta=dated?timestamp(a)-timestamp(b):0;
    return delta || (numbered?Number(a.id)-Number(b.id):0);
  });
}

function readThread(value:unknown):Thread {
  const root=row(value);
  const data=row(root.data??root);
  const t=row(data.ticket??data);
  const history=t.messages??data.messages??root.messages??t.replies??data.replies??root.replies;
  const entries=Array.isArray(history)?history:row(history).data;
  const initial=String(t.message??t.description??'');
  if(!Array.isArray(entries)&&(!initial||history!=null))throw Error('Unexpected conversation response.');
  const messages:Message[]=chronological(Array.isArray(entries)?entries:[]).map(m=>{
    const body=m.message??m.body;
    if(typeof body!=='string')throw Error('Unexpected message data.');
    return {body,sender:messageSender(m),userId:Number(m.user_id)>0?String(m.user_id):undefined,time:date(m.created_at)};
  });
  if(initial && (messages[0]?.body!==initial||messages[0].sender==='from-support'))
    messages.unshift({body:initial,sender:'mine',time:date(t.created_at)});

  const companyName=t.company_name??row(t.company).name;
  const companyId=t.company_id??row(t.company).id;
  const company=[companyName,companyId&&('Company #'+companyId)].filter(Boolean).join(' · ');
  return {ticket:ticket(t),messages,company,total:Number(row(history).total)||messages.length,pages:Number(row(history).last_page)||1};
}
function failure(e:unknown){
  if(e instanceof ApiError && Object.keys(e.fields).length)return Object.values(e.fields).flat().join(' ');
  return e instanceof Error?e.message:'Unable to complete request. Please try again.';
}
function useResource<T>(path:string,parse:(raw:unknown)=>T){
  const [version,setVersion]=useState(0);
  const [state,setState]=useState<{path:string;version:number;data?:T;error?:string}>();
  useEffect(()=>{
    const controller=new AbortController();
    request(path,'GET',undefined,false,controller.signal).then(parse).then(data=>{
      if(!controller.signal.aborted)setState({path,version,data});
    }).catch(e=>{
      if(!controller.signal.aborted)setState({path,version,error:failure(e)});
    });
    return ()=>controller.abort();
  },[path,version,parse]);
  const loading=state?.path!==path||state.version!==version;
  return {loading,data:loading?undefined:state.data,error:loading?undefined:state.error,refresh:()=>setVersion(v=>v+1)};
}

function Badge({status}:{status:Status}){
  return <span className={'support-status '+status}>{statuses[status]}</span>;
}
function LoadState({loading,error,refresh}:{loading:boolean;error?:string;refresh:()=>void}){
  if(loading)return <p role="status">Loading…</p>;
  if(error)return <div className="fs-error" role="alert">{error}<button className="fs-btn fs-secondary" onClick={refresh}>Retry</button></div>;
  return null;
}

function Editor({path,action,onSaved,onBusy,busy}:{path:string;action:'create'|'reply'|'reopen';onSaved:()=>void;onBusy:(busy:boolean)=>void;busy:boolean}){
  const [subject,setSubject]=useState('');
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const creating=action==='create';
  const label=creating?'Create ticket':action==='reply'?'Send reply':'Reopen ticket';
  async function submit(event:FormEvent){
    event.preventDefault();
    if(busy)return;
    if(creating&&!subject.trim())return setError('Enter a subject.');
    if(!message.trim())return setError(creating?'Enter a description.':'Enter a message.');
    setError('');
    onBusy(true);
    try{
      await request(path,'POST',{...(creating?{subject:subject.trim()}:{}),message:message.trim()});
      setMessage('');
      onSaved();
    }catch(e){setError(failure(e))}
    finally{onBusy(false)}
  }
  return <form onSubmit={submit}>
    {creating&&<label className="fs-field">Subject<input placeholder="Briefly describe the issue" required disabled={busy} value={subject} onChange={e=>setSubject(e.target.value)}/></label>}
    <label className="fs-field">{creating?'Description':action==='reply'?'Your reply':'Why are you reopening this ticket?'}
      <textarea placeholder={creating?"What happened, and what did you expect?":"Write a message…"} required disabled={busy} rows={creating?6:3} value={message} onChange={e=>setMessage(e.target.value)}/>
    </label>
    {error&&<div role="alert" className="fs-error">{error}</div>}
    <button className="fs-btn fs-primary" disabled={busy}><Send size={16}/>{busy?'Sending…':label}</button>
  </form>;
}

function Conversation({id,back,userId}:{id:string;back:()=>void;userId:string}){
  const path=base+'/'+encodeURIComponent(id);
  const [page,setPage]=useState(1);
  const resource=useResource(path+'?page='+page,readThread);
  const latest=()=>page===1?resource.refresh():setPage(1);
  const [busy,setBusy]=useState(false);
  const log=useRef<HTMLDivElement>(null);
  const [thread,setThread]=useState<Thread>();
  const count=thread?.total??0;
  const pages=thread?.pages??1;
  useEffect(()=>{if(resource.data)setThread(resource.data)},[resource.data]);
  useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight},[thread,page]);
  const action=thread?.ticket.status==='resolved'?'reopen':'reply';
  return <div className="support-chat">
    <nav aria-label="Conversation controls">
      <button disabled={busy} onClick={back}><ArrowLeft size={16}/>Back to tickets</button>
      <button disabled={busy||resource.loading} onClick={latest}><RefreshCw size={16}/>Refresh</button>
    </nav>
    <section className="fs-panel">
      <LoadState {...resource}/>
      {thread&&<>
        <header>
          <div>
            <h2>{thread.ticket.subject}</h2>
            <p>{thread.company&&thread.company+' · '}Ticket #{id}</p>
          </div>
          <Badge status={thread.ticket.status}/>
        </header>
        <div className="chat-pages">
          <span>{count} {count===1?'message':'messages'} · Page {page} of {pages}</span>
          <button disabled={busy||resource.loading||page>=pages} onClick={()=>setPage(page+1)}>Older</button>
          <button disabled={busy||resource.loading||page===1} onClick={()=>setPage(page-1)}>Newer</button>
        </div>
        <div className="support-log" role="log" aria-label="Conversation" ref={log}>
          {!count&&<p>No messages yet.</p>}
          {thread.messages.map((m,i)=><article className={m.sender} key={i}>
            <small>
              <strong>{m.sender==='from-support'?<Headset size={15}/>:<UserRound size={15}/>}{m.sender==='mine'&&m.userId&&m.userId!==userId?'Company Admin #'+m.userId:senderLabels[m.sender]}</strong>
              {m.time&&<time>{m.time}</time>}
            </small>
            <p>{m.body}</p>
          </article>)}
        </div>
        <Editor action={action} path={path+'/'+action} busy={busy||resource.loading||!!resource.error} onBusy={setBusy} onSaved={latest}/>
      </>}
    </section>
  </div>;
}

export function Support({userId}:{userId:string}){
  const [status,setStatus]=useState('');
  const [page,setPage]=useState(1);
  const [screen,setScreen]=useState<{id:string}|'new'|'list'>('list');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  return <div className="fs-support">
    {screen==='list'&&<header className="support-hero">
      <div><h1>Platform Support</h1>
      <p>Contact the Super Admin and track your requests.</p>
      <button className="fs-btn fs-primary" onClick={()=>{setNotice('');setScreen('new')}}><Plus size={17}/>New ticket</button></div>
      <div className="support-art" aria-hidden="true">
        <Headset size={98} strokeWidth={1.6}/><MessageSquareMore size={54}/><Check size={38}/><Sparkle size={21}/>
      </div>
    </header>}
    {notice&&<p className="support-notice" role="status"><Check size={17}/>{notice}</p>}
    {screen==='new'?<section className="fs-panel support-new">
      <div className="support-bar"><h2><Ticket size={23}/> New ticket</h2><button className="fs-btn fs-secondary" disabled={busy} onClick={()=>setScreen('list')}>Cancel</button></div>
      <Editor path={base} action="create" busy={busy} onBusy={setBusy} onSaved={()=>{
        setStatus('');setPage(1);setScreen('list');setNotice('Ticket created.');
      }}/>
    </section>:screen==='list'?<TicketList status={status} page={page} changeStatus={s=>{setStatus(s);setPage(1);setNotice('')}}
      changePage={setPage} open={id=>{setNotice('');setScreen({id})}}/>:
      <Conversation userId={userId} id={screen.id} back={()=>setScreen('list')}/>}
  </div>;
}

function TicketList({status,page,changeStatus,changePage,open}:{
  status:string;page:number;changeStatus:(s:string)=>void;changePage:(page:number)=>void;open:(id:string)=>void;
}){
  const resource=useResource(base+'?page='+page+(status?'&status='+status:''),readPage);
  const {data}=resource;
  useEffect(()=>{if(data&&page>data.last)changePage(data.last)},[data,page,changePage]);
  return <section className="fs-panel support-list" aria-label="Support tickets">
    <div className="support-tabs" role="group" aria-label="Ticket status">
      {Object.entries({'':'All tickets',...statuses}).map(([key,label])=>
        <button key={key} aria-pressed={status===key} onClick={()=>changeStatus(key)}>
          {key?<i className={key}/>:<Inbox size={17}/>}{label}
        </button>)}
    </div>
    <LoadState {...resource}/>
    {data&&<>
      {!data.items.length?<div className="support-empty">
        <Inbox size={40} strokeWidth={1.5}/>
        <h2>{status?'No tickets with this status.':'No tickets yet'}</h2>
        {status?<button className="fs-btn fs-secondary" onClick={()=>changeStatus('')}>Show all tickets</button>
          :<p>Create your first ticket using the New ticket button above.</p>}
      </div>:<div className="support-columns" aria-hidden="true"><span>Ticket</span><span>Status</span><span>Last updated</span></div>}
      {data.items.map(t=><button key={t.id} className="support-row" onClick={()=>open(t.id)}>
        <span className="support-subject"><Ticket size={20}/><span><strong>{t.subject}</strong><small>#{t.id}</small></span></span>
        <Badge status={t.status}/><time>{t.updated||'—'}</time><ChevronRight size={17}/>
      </button>)}
      {data.last>1&&<div className="support-bar">
        <button className="fs-btn fs-secondary" disabled={page<=1} onClick={()=>changePage(page-1)}>Previous</button>
        <small>Page {page} of {data.last}</small>
        <button className="fs-btn fs-secondary" disabled={page>=data.last} onClick={()=>changePage(page+1)}>Next</button>
      </div>}
    </>}
  </section>;
}
