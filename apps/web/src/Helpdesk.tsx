import {useEffect,useRef,useState,type ReactNode} from 'react';
import {request} from '@fieldsphere/api-client';
import {ArrowLeft,ChevronRight} from 'lucide-react';
import './helpdesk.css';

type Ticket={id:number;subject:string;description:string;status:string;priority:string;assignee_id:number|null;
  requester_id:number;last_message:string|null;last_message_at:string|null;unread_count:number};
type Entry={id:number;sender_name:string;sender_role:string;sender_id:number;event:string;note:string|null;created_at:string};
type Page<T>={data:T[];last_page:number};
type Detail={ticket:Ticket;history:Page<Entry>;unread_count:number;last_read_event_id:number|null};
type Totals={unread_tickets:number;unread_messages:number};
const base='/helpdesk/tickets';
const update='fieldsphere:helpdesk-update';
export function refreshHelpdesk(){window.dispatchEvent(new Event(update))}
const format=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'});
function time(raw:string|null){
  const ms=Date.parse(raw||'');
  return Number.isFinite(ms)?format.format(ms)+' IST':'';
}

// Keep the current view while refreshing. Ignore responses for previous pages.
function useInbox<T>(path:string,version=0){
  const [data,setData]=useState<{path:string;value:T}>();
  const [error,setError]=useState('');
  useEffect(()=>{
    let active=true;
    let controller:AbortController|undefined;
    let timer:number;
    async function load(){
      clearTimeout(timer);
      controller?.abort();
      if(document.hidden)return;
      const current=new AbortController();
      controller=current;
      try{
        const value=await request(path,'GET',undefined,false,current.signal) as T;
        if(!active||current.signal.aborted)return;
        if(!value)throw Error('Empty helpdesk response.');
        setData({path,value});setError('');
      }catch(e){
        if(active&&!current.signal.aborted)setError(e instanceof Error?e.message:'Helpdesk unavailable.');
      }finally{
        if(active&&!current.signal.aborted)timer=window.setTimeout(load,15000);
      }
    }
    setError('');
    void load();
    document.addEventListener('visibilitychange',load);
    window.addEventListener(update,load);
    return ()=>{
      active=false;clearTimeout(timer);controller?.abort();
      document.removeEventListener('visibilitychange',load);
      window.removeEventListener(update,load);
    };
  },[path,version]);
  return {value:data?.path===path?data.value:undefined,error};
}

export function HelpdeskBadge(){
  const {value,error}=useInbox<Totals>('/helpdesk/unread-count');
  if(error)return <span title="Unread count unavailable" aria-label="Unread count unavailable">!</span>;
  if(!value?.unread_tickets)return null;
  const label=value.unread_tickets+' unread tickets, '+value.unread_messages+' new updates';
  return <span className="hd-count" role="status" aria-label={label} title={label}>{value.unread_tickets}</span>;
}

function Pager({page,last,change}:{page:number;last:number;change:(page:number)=>void}){
  if(last<=1)return null;
  return <div className="fs-pagination">
    <button disabled={page===1} onClick={()=>change(page-1)}>Previous</button>
    <span>Page {page} of {last}</span>
    <button disabled={page>=last} onClick={()=>change(page+1)}>Next</button>
  </div>;
}

export function Helpdesk({version,userId,actions,covered}:{version:number;userId:string;actions:(ticket:Ticket)=>ReactNode;covered:boolean}){
  const [page,setPage]=useState(1);
  const [search,setSearch]=useState('');
  const [id,setId]=useState<number>();
  const {value,error}=useInbox<Page<Ticket>>(base+'?page='+page,version);
  const rows=value?.data?.filter(t=>[t.subject,t.description,t.last_message,t.status,t.id].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  if(id)return <History key={id} {...{id,version,userId,actions,covered}} back={()=>setId(undefined)}/>;
  return <section className="fs-panel hd-panel">
    <div className="fs-panel-head fs-list-head"><h2>Ticket queue</h2>
      <label className="fs-search"><input type="search" aria-label="Search displayed tickets" placeholder="Search displayed tickets" value={search} onChange={e=>setSearch(e.target.value)}/></label>
    </div>
    {error&&<p role="alert" className="fs-error">{error}</p>}
    {!rows&&!error&&<p role="status">Loading tickets…</p>}
    {rows?.length===0&&<p>{search?'No matching tickets on this page.':'No tickets yet.'}</p>}
    {rows?.map(t=><button key={t.id} className={'hd-ticket'+(t.unread_count?' hd-new':'')} onClick={()=>setId(t.id)}>
      <span><strong>#{t.id} · {t.subject}</strong>
        <small>{t.status.replaceAll('_',' ')} · {t.priority} · {time(t.last_message_at)}</small>
        <span className="hd-preview">{t.last_message||t.description}</span>
      </span>
      {t.unread_count>0&&<span className="hd-count">{t.unread_count} new</span>}
      <ChevronRight size={17}/>
    </button>)}
    {value&&<Pager page={page} last={value.last_page} change={setPage}/>}
  </section>;
}

function History({id,version,userId,actions,covered,back}:{id:number;version:number;userId:string;actions:(ticket:Ticket)=>ReactNode;covered:boolean;back:()=>void}){
  const [page,setPage]=useState(1);
  const path=base+'/'+id;
  const {value,error}=useInbox<Detail>(path+'?page='+page,version);
  const [readError,setReadError]=useState('');
  const [retry,setRetry]=useState(0);
  const newest=useRef<HTMLElement>(null);
  const entries=value?.history?.data;
  const eventId=entries?.[0]?.id;
  const unread=value?.unread_count;
  useEffect(()=>{
    const node=newest.current;
    if(!node||covered||page!==1||!unread||!eventId)return;
    let active=true;
    let sent=false;
    const observer=new IntersectionObserver(events=>{
      if(!active||sent||document.hidden||!events.some(e=>e.isIntersecting))return;
      sent=true;
      observer.disconnect();
      setReadError('');
      request(path+'/read','POST',{last_read_event_id:eventId}).then(()=>{
        refreshHelpdesk();
      }).catch(()=>{
        if(active)setReadError('Could not mark updates as read.');
      });
    });
    function observeVisible(){
      observer.disconnect();
      if(!document.hidden&&!sent&&node)observer.observe(node);
    }
    observeVisible();
    document.addEventListener('visibilitychange',observeVisible);
    return ()=>{
      active=false;observer.disconnect();
      document.removeEventListener('visibilitychange',observeVisible);
    };
  },[path,page,covered,unread,eventId,retry]);
  return <section className="fs-panel hd-panel">
    <button className="fs-btn fs-secondary" onClick={back}><ArrowLeft size={16}/>Back to tickets</button>
    {error&&<p className="fs-error" role="alert">{error}</p>}
    {!value&&!error&&<p role="status">Loading conversation…</p>}
    {value&&entries&&<>
      <h2>#{id} · {value.ticket.subject}</h2>
      <small>{value.ticket.status.replaceAll('_',' ')} · {value.ticket.priority} · Requester #{value.ticket.requester_id} · {value.ticket.assignee_id?'Assigned to #'+value.ticket.assignee_id:'Unassigned'}</small>
      <p>{value.ticket.description}</p>
      <div className="fs-selected-actions">{actions(value.ticket)}</div>
      {!!unread&&readError&&<div className="fs-error" role="alert">{readError}<button onClick={()=>setRetry(n=>n+1)}>Retry</button></div>}
      <h3>Latest activity</h3>
      {entries.map((e,i)=><article key={e.id} ref={i===0?newest:null} className={e.id>(value.last_read_event_id??0)&&String(e.sender_id)!==userId&&value.unread_count?'hd-new':''}>
        <strong>{e.sender_name} · {e.sender_role}</strong>
        <small>{e.event} · {time(e.created_at)}</small>
        {e.note&&<p>{e.note}</p>}
      </article>)}
      <Pager page={page} last={value.history.last_page} change={setPage}/>
    </>}
  </section>;
}
