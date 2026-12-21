import {useEffect, useId, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight, Check, Clock3, MapPin, Pause, Play, Receipt, Route, ShoppingBag, Target, Users, Wrench} from 'lucide-react';
import './fieldTour.css';

type Slide = {
  label:string;
  icon:typeof Clock3;
  title:string;
  copy:string;
  feature:string;
  preview:string;
  rows:[string,string][];
};

const benefits:Slide[] = [
  {label:'Live tracking',icon:MapPin,title:'Who’s closest to the next stop?',
    copy:'Check the latest location and update time before sending someone across town. Review the route later if a customer asks when the team arrived.',
    feature:'tracking',preview:'Morning route',rows:[['Lake Road','09:15'],['Market Square','10:20'],['Park Street','Next stop']]},
  {label:'Attendance',icon:Clock3,title:'Resolve a missed punch while the day is fresh.',
    copy:'Compare shift times with punch records and photos. Managers can review a correction alongside the reason the employee gave.',
    feature:'attendance',preview:'Shift review',rows:[['Scheduled shift','9 am – 6 pm'],['Check-in','8:54 am'],['Check-out','6:08 pm']]},
  {label:'Client visits',icon:Route,title:'Pick up where the last visit ended.',
    copy:'Keep notes, photos and outcomes with each visit. The next rep can see what the customer asked for before heading back.',
    feature:'visits',preview:'Lake Road Stores',rows:[['Visit status','Completed'],['Photo evidence','2 photos'],['Next action','Send quote']]},
  {label:'Expenses',icon:Receipt,title:'Check the details behind a travel claim.',
    copy:'Review the trip distance, vehicle and receipts against your company policy before approving reimbursement.',
    feature:'expenses',preview:'Travel claim',rows:[['Distance','32 km'],['Rate per km','₹5'],['Claim total','₹160']]},
];

const teams:Slide[] = [
  {label:'Field sales',icon:ShoppingBag,title:'Turn a store visit into an order.',
    copy:'Plan the day’s beat, check stock with the retailer and book the order on site. Record each payment so the next rep knows what’s due.',
    feature:'orders',preview:'Order summary',rows:[['Order value','₹12,000'],['Payment received','₹9,000'],['Balance due','₹3,000']]},
  {label:'Field service',icon:Wrench,title:'Give technicians a clear job to finish.',
    copy:'Assign the repair, set a deadline and specify the proof you need. Review the completed task before following up with the customer.',
    feature:'tasks',preview:'Equipment repair',rows:[['Technician','Assigned'],['Site visit','Completed'],['Repair photo','Attached']]},
  {label:'Team leads',icon:Target,title:'Know where to focus the next sales call.',
    copy:'Compare team sales with the weekly goal. Review the remaining gap with each rep and choose which leads to call next.',
    feature:'targets',preview:'Weekly sales',rows:[['Team target','₹80,000'],['Sales booked','₹68,000'],['Remaining','₹12,000']]},
  {label:'HR & admin',icon:Users,title:'Plan cover before approving leave.',
    copy:'Check leave allowances and upcoming shifts together. Find the visits that need a replacement and arrange cover before the team heads out.',
    feature:'leaves',preview:'Friday roster',rows:[['Scheduled staff','12'],['On leave','2'],['Available','10']]},
];

export function FieldTour({byTeam=false}:{byTeam?:boolean}){
  const slides=byTeam?teams:benefits;
  const id=useId();
  const section=useRef<HTMLElement>(null);
  const [index,setIndex]=useState(0);
  const [playing,setPlaying]=useState(()=>!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [inView,setInView]=useState(false);
  const slide=slides[index];

  useEffect(()=>{
    const observer=new IntersectionObserver(([entry])=>setInView(entry.isIntersecting),{threshold:0.3});
    observer.observe(section.current!);
    return ()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    if(!playing||!inView)return;
    const timer=window.setInterval(()=>setIndex(i=>(i+1)%slides.length),7000);
    return ()=>window.clearInterval(timer);
  },[playing,inView,slides]);

  function choose(i:number){
    setPlaying(false);
    setIndex(i);
    document.getElementById(id+'-tab-'+i)?.focus({preventScroll:true});
  }

  return <section ref={section} className={'ft-tour'+(byTeam?' ft-team':'')} aria-labelledby={id}>
    <div className="fs-section-title">
      <span className="fs-eyebrow">{byTeam?'BY TEAM':'FIELDSPHERE IN ACTION'}</span>
      <h2 id={id}>{byTeam?'How does your team work in the field?':'Why teams choose FieldSphere'}</h2>
    </div>
    <div className="ft-controls">
      <div role="tablist" aria-labelledby={id}>
        {slides.map(({label,icon:Icon},i)=>
          <button key={label} type="button" id={id+'-tab-'+i} role="tab" aria-selected={index===i}
            aria-controls={id+'-panel'} tabIndex={index===i?0:-1} onClick={()=>choose(i)}
            onKeyDown={e=>{
              const keys:Record<string,number>={ArrowRight:(i+1)%slides.length,ArrowLeft:(i+slides.length-1)%slides.length,Home:0,End:slides.length-1};
              if(Object.hasOwn(keys,e.key)){e.preventDefault();choose(keys[e.key])}
            }}><Icon size={18}/>{label}</button>)}
      </div>
      <button type="button" aria-label={playing?'Pause slideshow':'Play slideshow'} onClick={()=>setPlaying(!playing)}>
        {playing?<Pause size={16}/>:<Play size={16}/>}
      </button>
    </div>
    <div role="tabpanel" id={id+'-panel'} aria-labelledby={id+'-tab-'+index} onFocus={()=>setPlaying(false)}>
      <div className="ft-panel" key={slide.label}>
        <div className="ft-copy">
          <h3>{slide.title}</h3><p>{slide.copy}</p>
          <Link to={'/features/'+slide.feature}>See how it works <ArrowRight size={17}/></Link>
        </div>
        <div className="ft-card">
          <div><slide.icon size={21}/><strong>{slide.preview}</strong><small>Example</small></div>
          {slide.feature==='tracking'&&<svg viewBox="0 0 330 54" aria-hidden="true">
            <path d="M15 39 C70 39 82 8 150 18 S250 58 313 12" fill="none" stroke="#6558f5" strokeWidth="4" pathLength="1"/>
            {[[15,39],[150,18],[313,12]].map(([x,y])=><circle key={x} cx={x} cy={y} r="7" fill="#009c89" stroke="white" strokeWidth="2"/>)}
          </svg>}
          {slide.rows.map(([name,value])=><div key={name}><Check size={16}/>{name}<b>{value}</b></div>)}
        </div>
      </div>
    </div>
  </section>
}
