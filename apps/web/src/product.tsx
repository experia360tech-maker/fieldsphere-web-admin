import {Address} from './LocationLabel';
import {AttendanceMap} from './AttendanceMap';
import {LocationField} from './LocationField';
import {currentPosition,lookup,locationText,lookupError,type Position} from './locationLookup';
import teamPhoto from './field-team.png';
import {RoutePreview} from './RoutePreview';
import {FieldTour} from './FieldTour';
import {featureCards,publicPages,guides} from './marketingContent';
import {RoleEditor,PermissionSummary} from './RoleEditor';
import {ShiftField} from './ShiftField';
import {shiftTimes} from './shift';
import {PushControl,disconnectPush} from './push';
import {displayRow,placeName,point,type Point} from './places';
import React,{createContext,useContext,useEffect,useMemo,useRef,useState} from 'react';
import {Link,useNavigate,useParams,useLocation} from 'react-router-dom';
import {Eye,EyeOff,Activity,ArrowRight,ArrowUpRight,BarChart3,Building2,CalendarDays,Check,CheckCircle2,ChevronDown,ChevronLeft,ChevronRight,ClipboardCheck,ClipboardList,Clock3,Download,FileCheck2,FileText,Filter,Globe2,Layers,LocateFixed,LogOut,MapPin,Menu,Navigation,Plus,RefreshCw,Route as RouteIcon,Search,Settings2,Shield,ShieldCheck,Target,Users,Wallet,WifiOff,X} from 'lucide-react';
import {API_BASE,ApiError,hasToken,login as apiLogin,logout as apiLogout,request,setToken,toFormData} from '@fieldsphere/api-client';
import {groups,visible,allows,available as canUse,grantsFor,scopeFor} from './access';
import catalog from './api-catalog.json';
import 'leaflet/dist/leaflet.css';

type R=Record<string,unknown>;
type Field={key:string;type:string;required?:boolean;options?:string[];exampleShape?:unknown};
type Operation={id:string;method:string;path:string;module:string;label:string;roles:string[];fields:Field[];files:string[];download:boolean;query:Field[]};
const operations=catalog as Operation[];
const asObj=(v:unknown):R=>v&&typeof v==='object'&&!Array.isArray(v)?v as R:{};
const nowDate=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});
const phrase=(s:string)=>s.replace(/location_label$/,'location').replaceAll('_',' ').replace(/\b\w/g,a=>a.toUpperCase());
const failure=(e:unknown)=>e instanceof ApiError?`${e.message}${Object.entries(e.fields).length?' · '+Object.entries(e.fields).map(([k,v])=>`${phrase(k)}: ${v.join(', ')}`).join(' · '):''}`:e instanceof Error?e.message:String(e);
const navItems=[
 ['overview','Overview',BarChart3],

 ['payroll','Payroll',Wallet],['inventory','Inventory',Layers],['leads','Leads',Users],
 ['permissions','My Permissions',Shield],['roles','Custom roles',Shield],['travel','Travel',RouteIcon],
 ['audit-logs','Audit logs',FileText],['helpdesk','Helpdesk',ClipboardList],
 ['beats', 'Beat Planning', RouteIcon],['categories', 'Product Categories', Layers],['products', 'Products', Layers],['orders', 'Orders & Payments', Wallet],['sales', 'Sales Reports', BarChart3],['targets', 'Targets', Target],['site-stays', 'Site History', MapPin],['people','Employees',Users],['teams','Teams',Building2],['attendance','Attendance',Clock3],['shifts','Shifts & Roster',CalendarDays],['corrections','Corrections',ClipboardCheck],['tracking','Live Tracking',Navigation],['geofences','Geofences',MapPin],['tasks','Tasks',ClipboardList],['clients','Clients',Users],['plans','Visit Plans',RouteIcon],['visits','Visits',LocateFixed],['leaves','Leaves',CalendarDays],['leave-policies','Leave Policies',Shield],['expenses','Expenses',Wallet],['expense-policies','Expense Policies',FileCheck2],['reports','Reports',FileText],['company','Company',Settings2]
] as const;
const canViewModule=(id:string,user:R|null)=>visible(id,user,operations);
const modulePrimary:Record<string,string>={
 payroll:'/payslips', inventory:'/inventory/stock', leads:'/leads', permissions:'/me/permissions',
 roles:'/roles', travel:'/travel', 'audit-logs':'/audit-logs', helpdesk:'/helpdesk/tickets',
 beats:'/beats',categories:'/product-categories',products:'/products',orders:'/orders',sales:'/reports/sales',targets:'/targets','site-stays':'/locations/site-stays',people:'/employees',teams:'/teams',attendance:'/attendance',shifts:'/attendance/shifts',corrections:'/attendance/corrections',tracking:'/locations/live',geofences:'/locations/geofences',tasks:'/tasks',clients:'/clients',plans:'/client-plans',visits:'/visits',leaves:'/leaves','leave-policies':'/leaves/policies',expenses:'/expenses','expense-policies':'/expenses/policies',reports:'/reports/performance',company:'/company'};
const moduleInfo:Record<string,string>={roles:'Create a role, choose what it can access, then assign it to employees or managers.',beats:'Plan recurring customer routes and monitor stop completion.',categories:'Browse and manage product categories.',products:'Browse live catalog pricing and availability.',orders:'Book orders and record payments already received.',sales:'Review sales and outstanding balances.',targets:'Review individual and team goals and achievement.', 'site-stays':'Review recorded time inside company sites.',overview:'Your organization, current workforce status and performance — directly from Laravel.',people:'Manage the employee directory and reporting hierarchy.',teams:'Organize the teams in your company.',attendance:'View actual punches, photos and attendance history.',shifts:'Create and inspect working shifts and rosters.',corrections:'Review attendance correction requests and decisions.',tracking:'View active GPS positions and historical routes.',geofences:'Manage company circular GPS boundaries.',tasks:'Assign, review and complete field tasks.',clients:'Maintain customers and their geographical locations.',plans:'Schedule and reschedule customer visits.',visits:'Capture site visits, field notes and supporting photos.',leaves:'Request, review and track leave.', 'leave-policies':'Configure company leave types and allowances.',expenses:'Submit expense receipts and manage approvals.','expense-policies':'Configure company expenses and mileage policies.',reports:'Analyze daily activity and export real performance reports.',company:'Read and update your company settings.'};
const iconFor=(name:string)=>navItems.find(item=>item[0]===name)?.[2] || Layers;
function collection(v:unknown):R[]{if(Array.isArray(v))return v.map(asObj);const o=asObj(v);if(Array.isArray(o.data))return o.data.map(asObj);for(const key of ['results','employees','roles']){const nested=asObj(o[key]);if(Array.isArray(nested.data))return nested.data.map(asObj);}if(asObj(o.timeline).data&&Array.isArray(asObj(o.timeline).data))return (asObj(o.timeline).data as unknown[]).map(asObj);if(Array.isArray(o.tasks))return o.tasks.map(asObj);return []}
function pages(v:unknown){let o=asObj(v);for(const key of ['timeline','results','employees','roles'])if(asObj(o[key]).current_page){o=asObj(o[key]);break;}return {page:Number(o.current_page||1),last:Number(o.last_page||1),total:Number(o.total||0)};}
function render(v:unknown):string {if(v===null||v===undefined)return '—';if(typeof v==='boolean')return v?'Yes':'No';if(typeof v==='object')return JSON.stringify(v);return String(v)}
function downloadFile(blob:Blob,name:string){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name.replace(/[^a-z0-9._-]+/gi,'-');document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}

// Session is restored by /me; no fabricated account or default role.
type Auth={companyName:string;user:R|null;loading:boolean;signIn:(email:string,password:string)=>Promise<void>;signOut:()=>Promise<void>;refresh:()=>Promise<void>};
const AuthCtx=createContext<Auth|null>(null);
async function profileWithAccess(){
 const profile=asObj(await request('/me'));
 const access=await request('/me/permissions');
 return {...profile,role:profile.role,grants:grantsFor(profile.role,access)};
}
export function AppProvider({children}:{children:React.ReactNode}){const [user,U]=useState<R|null>(null),[loading,L]=useState(true);
 async function refresh(){if(!hasToken()){U(null);L(false);return;}try{U(await profileWithAccess());}catch(e){U(null);if(e instanceof ApiError&&e.status===401)setToken('');}finally{L(false);}}
 useEffect(()=>{void refresh();const expired=()=>{U(null);L(false);};window.addEventListener('fieldsphere:expired',expired);return()=>window.removeEventListener('fieldsphere:expired',expired)},[]);
 async function signIn(email:string,password:string){L(true);try{await apiLogin(email,password);const profile=await profileWithAccess();if(!['admin','manager','employee'].includes(String(profile.role)))throw Error('Unsupported account role');U(profile);}finally{L(false);}}
 async function signOut(){try{await disconnectPush().catch(()=>{});await apiLogout();}finally{U(null);L(false);}}
 useEffect(()=>{
  if(!user)return;
  let active=true;
  async function check(){
   try{
    const grants=grantsFor(user?.role,await request('/me/permissions'));
    if(active && JSON.stringify(grants)!==JSON.stringify(user?.grants))
     U(previous=>previous===user?{...previous,grants}:previous);
   }catch(e){if(active && e instanceof ApiError && e.status===401)U(null)}
  }
  window.addEventListener('focus',check);
  window.addEventListener('fieldsphere:refresh-access',check);
  return ()=>{active=false;window.removeEventListener('focus',check);window.removeEventListener('fieldsphere:refresh-access',check)};
 },[user]);
 const [companyName,setCompanyName]=useState('');
 const canReadCompany=allows(user,'/company');
 useEffect(()=>{
  setCompanyName('');
  if(!canReadCompany)return;
  let active=true;
  const load=async()=>{
   try{
    const company=asObj(await request('/company'));
    if(active)setCompanyName(String(company.name||''));
   }catch{if(active)setCompanyName('')}
  };
  void load();
  window.addEventListener('fieldsphere:company-updated',load);
  return ()=>{active=false;window.removeEventListener('fieldsphere:company-updated',load)};
 },[user?.id,canReadCompany]);
 return <AuthCtx.Provider value={{user,companyName:canReadCompany?companyName:'',loading,signIn,signOut,refresh}}>{children}</AuthCtx.Provider>}
function useAuth(){const v=useContext(AuthCtx);if(!v)throw Error('Auth provider missing');return v;}
const roleOf=(u:R|null)=>String(u?.role||'');
function Brand(){return <Link to="/" className="fs-brand"><span className="fs-mark"><Layers size={21}/></span><span>Field<span className="fs-accent">Sphere</span></span></Link>}
function IconButton({children,onClick,label,className=''}:{children:React.ReactNode;onClick:()=>void;label:string;className?:string}){return <button type="button" title={label} aria-label={label} className={'fs-iconbutton '+className} onClick={onClick}>{children}</button>}
function ErrorBox({error}:{error:string}){return error?<div role="alert" className="fs-error"><WifiOff size={18}/><span>{error}</span></div>:null}
function Empty({text='No records returned by the backend.'}:{text?:string}){return <div className="fs-empty"><FileText size={32}/><h3>No data</h3><p>{text}</p></div>}
function AuthLayout({children}:{children:React.ReactNode}){
  return <main className="fs-auth-shell">
    <div className="fs-login-visual">
      <Brand/>
      <span className="fs-eyebrow">FIELDSPHERE</span>
      <h1>One clear view of every field workday.</h1>
      <p>Plan shifts, follow customer visits and review expenses with your team in one workspace.</p>
      <div className="fs-auth-decoration">
        <div><Activity/>Live workforce data</div>
        <div><ShieldCheck/>Role-based access</div>
        <div><MapPin/>GPS tracking</div>
      </div>
      <div className="fs-auth-foot">FieldSphere · Field sales and service management</div>
    </div>
    <div className="fs-login-form">
      <div className="fs-auth-top"><Brand/><Link to="/">Back to website <ArrowRight size={16}/></Link></div>
      {children}
    </div>
  </main>
}

function RegistrationPassword({confirm=false}:{confirm?:boolean}){
  const [visible,setVisible]=useState(false);
  const name=confirm?'password_confirmation':'password';
  return <div className="fs-password">
    <label htmlFor={name}>{confirm?'Confirm password':'Password (12–72 characters)'}</label>
    <div>
      <input required id={name} name={name} type={visible?'text':'password'} autoComplete="new-password"
        minLength={12} maxLength={72} placeholder={confirm?'Repeat your password':'Create a password'}/>
      <button type="button" aria-controls={name} onClick={()=>setVisible(v=>!v)}
        aria-label={(visible?'Hide ':'Show ')+(confirm?'confirmed password':'password')}>
        {visible?<EyeOff size={19}/>:<Eye size={19}/>}
      </button>
    </div>
  </div>
}

export function Login(){const [showPassword,setShowPassword]=useState(false);const {user,loading,signIn}=useAuth();const nav=useNavigate();const [email,E]=useState(''),[password,P]=useState(''),[error,R]=useState(''),[busy,B]=useState(false);
 const loginState=useLocation().state;const from=loginState?.from;
 const destination=typeof from==='string'&&/^\/workspace\/[a-z-]+(?:\?[a-z0-9_=&]+)?$/.test(from)?from:'/workspace';
 useEffect(()=>{if(user)nav(destination,{replace:true})},[user,nav,destination]);
 return <AuthLayout><form className="fs-auth-card" onSubmit={async e=>{e.preventDefault();B(true);R('');try{await signIn(email.trim(),password);}catch(err){R(failure(err));}finally{B(false);}}}><span className="fs-eyebrow">WELCOME BACK</span><h2>Sign in to FieldSphere</h2><p>Use your company email and password to access your workspace.</p>{loginState?.registered&&<div className="fs-success" role="status">Company registered. Sign in with your admin email and password.</div>}<label>Email address<input required type="email" value={email} autoComplete="username" placeholder="you@company.com" onChange={e=>E(e.target.value)}/></label><div className="fs-password"><label htmlFor="login-password">Password</label>
 <div><input id="login-password" required type={showPassword?'text':'password'} value={password} autoComplete="current-password" placeholder="Your account password" onChange={e=>P(e.target.value)}/>
 <button type="button" aria-label={showPassword?'Hide password':'Show password'} aria-controls="login-password" onClick={()=>setShowPassword(v=>!v)}>
 {showPassword?<EyeOff size={19}/>:<Eye size={19}/>}</button></div></div><ErrorBox error={error}/><button className="fs-btn fs-primary" disabled={busy||loading}>{busy?'Signing in…':'Sign in securely'}<ArrowRight size={17}/></button><Link className="fs-btn fs-secondary" to="/register"><Building2 size={18}/>Register New Company</Link></form></AuthLayout>}
function Header(){const [open,O]=useState(false),[products,P]=useState(false);const {user}=useAuth();const location=useLocation();useEffect(()=>{O(false);P(false)},[location.pathname]);const featureLinks=featureCards.map(([title,,,slug])=>[title,slug]);return <header className="fs-site-header"><div className="fs-site-nav"><Brand/><nav className={'fs-site-links '+(open?'is-open':'')} aria-label="Main navigation"><div className="fs-product-link"><button type="button" aria-expanded={products} onClick={()=>P(!products)}>Products <ChevronDown size={15}/></button>{products&&<div className="fs-mega">{featureLinks.map(([label,slug])=><Link key={slug} to={'/features/'+slug} onClick={()=>{P(false);O(false)}}><CheckCircle2 size={17}/>{label}</Link>)}</div>}</div><Link to="/public/solutions">Solutions</Link><Link to="/public/integrations">Integrations</Link><Link to="/public/resources">Resources</Link><Link to="/public/support">Support</Link><Link to="/public/contact">Contact</Link><div className="fs-mobile-actions"><Link to={user?'/workspace':'/login'} className="fs-btn fs-primary">{user?'Open workspace':'Sign in'}<ArrowRight size={17}/></Link></div></nav><div className="fs-header-actions"><Link to={user?'/workspace':'/login'} className="fs-btn fs-primary">{user?'Open workspace':'Sign in'}<ArrowRight size={17}/></Link></div><IconButton className="fs-hamburger" onClick={()=>O(!open)} label={open?'Close navigation':'Open navigation'}>{open?<X/>:<Menu/>}</IconButton></div></header>}
function MarketingFooter(){return <footer className="fs-footer"><div><Brand/><p>One connected platform for people on the move.</p></div><div><strong>Platform</strong><Link to="/features/tracking">Tracking</Link><Link to="/features/attendance">Attendance</Link><Link to="/features/tasks">Tasks</Link><Link to="/features/reports">Reports</Link></div><div><strong>Company</strong><Link to="/public/solutions">Solutions</Link><Link to="/public/support">Support</Link><Link to="/public/contact">Contact</Link><Link to="/login">Employee login</Link></div><div className="fs-footer-bottom">FieldSphere · Field sales and service management</div></footer>}
export function Marketing(){return <div className="fs-marketing"><Header/><main><section className="fs-hero"><div className="fs-hero-content"><span className="fs-eyebrow"><span className="fs-live-dot"/> FIELD OPERATIONS PLATFORM</span><h1>Plan the route. <em>Track each visit.</em></h1><p>Manage shifts, customer visits, orders and payments in one place for your field sales and service teams.</p><div className="fs-hero-actions"><Link className="fs-btn fs-primary" to="/register">Register your company <ArrowRight size={18}/></Link><Link className="fs-btn fs-outline" to="/public/solutions">Explore solutions <ArrowUpRight size={18}/></Link></div><div className="fs-hero-checks"><span><CheckCircle2/> Live GPS tracking</span><span><CheckCircle2/> Visit planning</span><span><CheckCircle2/> Sales reports</span></div></div><RoutePreview/></section><section className="fs-marketing-inner"><FieldTour/><div className="fs-section-title"><span className="fs-eyebrow">BUILT FOR FIELD TEAMS</span><h2>What does your team need today?</h2><p>Choose a tool to see how it fits into a day in the field.</p></div><div className="fs-feature-grid">{featureCards.map(([title,desc,Icon,slug])=><Link to={'/features/'+slug} className="fs-feature-card" key={slug as string}><span className="fs-feature-icon"><Icon size={25}/></span><h3>{title as string}</h3><p>{desc as string}</p><span>Explore feature <ArrowUpRight size={16}/></span></Link>)}</div><FieldTour byTeam/><section className="fs-questions">
  <div className="fs-section-title"><h2>Questions from field teams</h2></div>
  <details><summary>How do I plan repeat visits to the same shops?</summary><p>Use <Link to="/features/beats">beat planning</Link> to group regular stops into routes. For a one-off appointment or a change of date, use a visit plan.</p></details>
  <details><summary>How can I check how long a team member spent on site?</summary><p>Set a geofence around the site, then open Site History to review recorded time inside that boundary. Check the visit notes for the work completed.</p></details>
  <details><summary>Can managers and reps have different access?</summary><p>Yes. Administrators can create custom roles and assign them to employees. For example, a rep can submit expenses while a manager reviews claims.</p></details>
  <details><summary>Do I need to register if my company already uses FieldSphere?</summary><p>Use your company account to <Link to="/login">sign in</Link>. If you need access, ask your company administrator to add you.</p></details>
</section><section className="fs-cta-banner"><div><span className="fs-eyebrow">YOUR WORKSPACE</span><h2>Ready to connect the whole team?</h2><p>Already part of a team? Sign in to see your assignments and upcoming visits.</p></div><Link to="/login" className="fs-btn fs-white">Sign in <ArrowRight size={18}/></Link></section></section></main><MarketingFooter/></div>}
function ContactPage(){
  const email=import.meta.env.VITE_CONTACT_EMAIL?.trim();
  return <div className="fs-marketing"><Header/>
    <main className="fs-static-page">
      <span className="fs-eyebrow">CONTACT FIELDSPHERE</span>
      <h1>How can we help?</h1>
      <p>Choose the team you need or find help with your account.</p>
      <div className="fs-contact-options">
        <section>
          <Building2/><h2>Sales &amp; setup</h2>
          <p>Tell us how many people work in the field and what you want to manage. Include any questions about setup or a product demo.</p>
          {email?<a className="fs-btn fs-primary" href={'mailto:'+email+'?subject=FieldSphere%20enquiry'}>{email}<ArrowRight size={16}/></a>:
            <div className="fs-contact-demo"><strong>sales@fieldsphere.example</strong><small>Example address · Does not receive email</small></div>}
        </section>
        <section>
          <ClipboardList/><h2>Contact support</h2>
          <p>Sign in and open a Helpdesk ticket with your company’s support team. Include the screen name and what happened. Leave out passwords and verification codes.</p>
          <Link className="fs-btn fs-primary" to="/workspace/helpdesk">Open Helpdesk <ArrowRight size={16}/></Link>
        </section>
      </div>
      <div className="fs-static-info"><h2>Can’t sign in?</h2>
        <p>Ask your company administrator to check your registered email and account status.</p>
        <Link to="/public/support">Read the troubleshooting guide →</Link>
      </div>
    </main><MarketingFooter/>
  </div>
}

function OrderProgress(){
  return <figcaption aria-hidden="true">
    <CheckCircle2/>
    <span className="order-stages">
      <span>Order booked</span>
      <span>Installation complete</span>
      <span>Sales reviewed</span>
    </span>
  </figcaption>
}

export function MarketingPage(){
  const stepsRef=useRef<HTMLOListElement>(null);
  const {page,slug}=useParams();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page, slug]);
  useEffect(()=>{
    if(page!=='solutions'||!stepsRef.current||!('IntersectionObserver' in window))return;
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(!entry.isIntersecting)continue;
        entry.target.classList.add('step-reached');
        observer.unobserve(entry.target);
      }
    },{threshold:0.35});
    stepsRef.current.querySelectorAll('li').forEach(step=>observer.observe(step));
    return ()=>observer.disconnect();
  },[page]);
  if(page==='contact')return <ContactPage/>;
  const feature=featureCards.find(item=>item[3]===slug);
  const [title,description,,key,tools,example]=feature??publicPages[page||'solutions']??publicPages.solutions;
  const guide=guides[key];
  const signIn=page==='support'||page==='integrations';
  const intro=<>
    <span className="fs-eyebrow">FIELDSPHERE PLATFORM</span>
    <h1>{title}</h1><p>{description}</p>
    <div className="fs-static-benefits">{tools.map(tool=><span key={tool}><CheckCircle2/>{tool}</span>)}</div>
    <Link className="fs-btn fs-primary" to={signIn?'/login':'/register'}>{signIn?'Sign in':'Register your company'} <ArrowRight size={17}/></Link>
  </>;
  return <div className="fs-marketing"><Header/><main className={page==='solutions'?'fs-static-page solutions-page':'fs-static-page'}>
    {page==='solutions'?<section className="solutions-intro">
      <div>{intro}</div>
      <figure>
        <img src={teamPhoto} width="1536" height="1024" alt="Two field reps reviewing a tablet outside a shop"/>
        <OrderProgress/>
      </figure>
    </section>:intro}
    <div className="fs-guide">
      <section>
        <h2>{guide.heading}</h2>
        <ol ref={stepsRef}>{guide.steps.map(([label,detail],index)=>
          <li key={label}>
            <span aria-hidden="true">{index+1}</span>
            <div><h3>{label}</h3><p>{detail}</p></div>
          </li>
        )}</ol>
        {feature&&<p className="fs-guide-note">Look under <strong>Tools and actions</strong> in each module. If an action is missing, check <strong>My Permissions</strong> or ask your administrator.</p>}
      </section>
      <aside>
        <div className="fs-static-info">
          <h2>{feature?'A day in the field':key==='support'?'Opening a support ticket':key==='resources'?'Your first visit':'How teams use FieldSphere'}</h2>
          <p>{example}</p>
        </div>
        <nav aria-label="Related guides">
          <h2>Related guides</h2>
          {featureCards.filter(item=>guide.related.includes(item[3])).map(([name,,Icon,id])=>
            <Link key={id} to={'/features/'+id}><Icon size={18}/>{name}<ArrowRight size={16}/></Link>
          )}
        </nav>
      </aside>
    </div>
  </main><MarketingFooter/></div>
}

const preferredColumns:Record<string,string[]>={beats:['name','work_date','user_id','stops_count','completed_count','cancelled_at'],products:['name','sku','category_id','price_paise','max_discount_percent','is_active'],categories:['name','is_active'],orders:['reference','client_id','total_paise','paid_paise','balance_paise','payment_status'],targets:['name','sales_paise','collections_paise','visits'], 'site-stays':['user_id','geofence_id','site_type','site_group','entered_at','exited_at','duration_seconds','end_reason'],clients:['name','company','phone','email','address','created_at'],people:['name','email','phone','role','team','status'],tasks:['title','assigned_to','client_id','due_date','priority','status'],attendance:['user_id','date','check_in_at','check_out_at','status'],visits:['client_id','user_id','check_in_at','check_out_at','status'],leaves:['user_id','type','start_date','end_date','status'],expenses:['user_id','category','amount','date','status']};
const hiddenField=(k:string)=>!(k in lookupPaths)||['category','leave_type'].includes(k)?/^(id|.*_id|password.*|.*token.*|.*secret.*|created_at|updated_at|deleted_at|current_page|last_page|per_page|links|.*_page_url|path|from|to)$/.test(k)||/^(assigned_to|created_by|reviewed_by)$/.test(k):false;
function Place({position}:{position:Point}){
 const [name,setName]=useState('');
 const {lat,lng,address}=position;
 const [detail,setDetail]=useState('');
 const pending=useRef<AbortController>();
 useEffect(()=>{
   setDetail('');
   return ()=>pending.current?.abort();
 },[lat,lng,address]);
 async function showAddress(){
   const controller=new AbortController();
   pending.current=controller;
   setDetail('Finding address…');
   try{
     const response=await lookup('reverse',position,controller.signal);
     if(!controller.signal.aborted)setDetail(locationText(response));
   }catch(error){if(!controller.signal.aborted)setDetail(lookupError(error))}
 }
 useEffect(()=>{
  let active=true;
  setName('');
  placeName({lat,lng,address}).then(text=>{if(active)setName(text)})
    .catch(()=>{if(active)setName('Location unavailable')});
  return ()=>{active=false};
 },[lat,lng,address]);
 return <span className="fs-place-label">
   <span title="Approximate location · GeoNames CC BY 4.0">{name||'Finding location…'}</span>
   {detail?<small role="status">{detail}</small>:<button type="button" onClick={event=>{
     event.stopPropagation();void showAddress();
   }}>Show address</button>}
 </span>;
}
function Cell({field,value}:{field:string;value:unknown}){if(value==null||value==='')return <span className="fs-muted">—</span>;if(field==='permissions'&&Array.isArray(value))return <PermissionSummary permissions={value}/>;if(field.endsWith('location_label')&&typeof value==='object')return <Place position={value as Point}/>;if(lookupPaths[field]&&field!=='category'&&field!=='leave_type'&&(typeof value==='number'||typeof value==='string'))return <ReferenceName field={field} value={value}/>;if(field.endsWith('_paise')&&typeof value==='number')return <>{(value/100).toLocaleString('en-IN',{style:'currency',currency:'INR'})}</>;if(typeof value==='boolean')return <>{value?'Yes':'No'}</>;if(typeof value==='string'&&(/^\d{4}-\d{2}-\d{2}T/.test(value)||/_at$/.test(field))&&!Number.isNaN(Date.parse(value)))return <>{new Date(value).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})}</>;if(['status','role','priority','payment_status','stage'].includes(field))return <span className="fs-record-status">{phrase(String(value))}</span>;if(Array.isArray(value))return value.length?<div className="fs-nested-list">{value.map((v,i)=><div key={i}><Cell field={field} value={v}/></div>)}</div>:<>None</>;if(typeof value==='object')return <div className="fs-nested-list">{Object.entries(displayRow(asObj(value))).filter(([k])=>!hiddenField(k)).map(([k,v])=><div key={k}><small>{phrase(k)}</small><Cell field={k} value={v}/></div>)}</div>;return <>{String(value)}</>}
function RecordDetails({record}:{record:R}){return <div className="fs-detail-grid">{Object.entries(displayRow(record)).filter(([k])=>!hiddenField(k)).map(([k,v])=><div className="fs-detail-field" key={k}><span>{referenceLabel(k)}</span><div><Cell field={k} value={v}/></div></div>)}</div>}
function TaskCompletion({task,onDone}:{task:R;onDone:()=>void}){const [answers,A]=useState<Record<string,string>>({}),[gps,G]=useState<GeolocationCoordinates|null>(null),[proof,P]=useState<File|null>(null),[otp,O]=useState(''),[error,E]=useState(''),[busy,B]=useState(false);const fields=Array.isArray(task.fields)?task.fields.map(asObj):[];async function submit(e:React.FormEvent){e.preventDefault();B(true);E('');try{const payload:R={answers:Object.fromEntries(fields.filter(f=>answers[String(f.key)]!==undefined&&answers[String(f.key)]!=='').map(f=>[String(f.key),f.type==='number'?Number(answers[String(f.key)]):f.type==='boolean'?Number(answers[String(f.key)]):answers[String(f.key)]]))};if(gps){payload.latitude=gps.latitude;payload.longitude=gps.longitude;}if(task.require_otp)payload.otp=otp;if(task.fence&&!gps)throw Error('Verify your location first.');if(task.require_proof&&!proof)throw Error('Attach proof first.');await request('/tasks/'+encodeURIComponent(String(task.id))+'/complete','POST',toFormData(payload,proof?{proof}:{}));onDone();}catch(e){E(failure(e))}finally{B(false)}}return <form className="fs-operation-form" onSubmit={submit}><h3>Complete task</h3>{fields.map(f=><label className="fs-field" key={String(f.key)}><span>{String(f.label??f.key)}{f.required?' *':''}</span>{f.type==='boolean'?<select required={!!f.required} value={answers[String(f.key)]??''} onChange={e=>A(a=>({...a,[String(f.key)]:e.target.value}))}><option value="">Choose</option><option value="1">Yes</option><option value="0">No</option></select>:<input required={!!f.required} type={f.type==='number'?'number':'text'} step="any" maxLength={2000} value={answers[String(f.key)]??''} onChange={e=>A(a=>({...a,[String(f.key)]:e.target.value}))}/>}</label>)}{Boolean(task.fence)&&<><ActualMap records={[asObj(task.fence)]} mode="geofences"/><button type="button" className="fs-btn fs-secondary" onClick={()=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>{G(p.coords);E('')},e=>E(e.message),{enableHighAccuracy:true,timeout:15000}):E('Location unavailable')}>{gps?'Location captured':'Verify current location'}</button></>}{Boolean(task.require_proof)&&<label className="fs-field">Proof<input required type="file" accept="image/jpeg,image/png,application/pdf" onChange={e=>P(e.target.files?.[0]??null)}/></label>}{Boolean(task.require_otp)&&<label className="fs-field">Verification code<input required pattern="[0-9]{6}" inputMode="numeric" value={otp} onChange={e=>O(e.target.value)}/></label>}<ErrorBox error={error}/><button className="fs-btn fs-primary" disabled={busy}>{busy?'Submitting…':'Complete task'}</button></form>}
function DataTable({value,search='',onSelect,module=''}:{value:unknown;search?:string;onSelect?:(r:R)=>void;module?:string}){const all=collection(value).map(displayRow);const records=all.filter(v=>JSON.stringify(v).toLowerCase().includes(search.toLowerCase()));const obj=asObj(value);if(!all.length){const isEnvelope=Array.isArray(value)||Array.isArray(obj.data)||Array.isArray(obj.tasks)||['current_page','last_page','per_page','links','first_page_url','next_page_url','total','meta','timeline'].some(k=>k in obj);if(!isEnvelope&&Object.keys(obj).length&&(module==='company'||module==='permissions'||module==='')){return <RecordDetails record={obj}/>}return <Empty text={module==='shifts'?'No shifts found for the selected date.':'No records available from the backend.'}/>}if(!records.length)return <Empty text="No records match your search."/>;const available=Array.from(new Set(all.flatMap(Object.keys))).filter(k=>!hiddenField(k)&&!/(password|secret|token|_photo$|^photo$|^receipt$)/i.test(k));const preferred=(preferredColumns[module]||[]).filter(k=>available.includes(k));const locations=available.filter(k=>k.endsWith('location_label'));
 const keys=Array.from(new Set([...locations,...(preferred.length?preferred:available)])).slice(0,8);return <div className="fs-table-scroll" role="region" aria-label="Backend records" tabIndex={0}><table className="fs-table"><thead><tr>{keys.map(k=><th key={k}>{phrase(k)}</th>)}{onSelect&&<th>Actions</th>}</tr></thead><tbody>{records.map((r,i)=><tr key={String(r.id??i)}>{keys.map(k=><td key={k}><Cell field={k} value={r[k]}/></td>)}{onSelect&&<td><button className="fs-text-btn" onClick={()=>onSelect(r)}>View <ArrowRight size={15}/></button></td>}</tr>)}</tbody></table></div>}
function Stat({label,value,Icon}:{label:string;value:unknown;Icon:typeof Users}){return <div className="fs-stat"><span className="fs-stat-icon"><Icon size={21}/></span><span>{label}</span><strong>{value===undefined||value===null?'—':typeof value==='number'?value.toLocaleString('en-IN'):String(value)}</strong></div>}
function Dashboard({refreshId}:{refreshId:number}){
 const {user,companyName}=useAuth();const role=roleOf(user),personal=role==='employee';const [data,D]=useState<R|null>(null),[busy,B]=useState(true),[err,E]=useState(''),[date,SD]=useState(nowDate),[extras,SX]=useState<Record<string,R[]>>({}),[issues,SI]=useState<string[]>([]);
 useEffect(()=>{let dead=false;B(true);E('');D(null);SX({});SI([]);const scope=personal?'mine':'team';request('/dashboard?scope='+scope+'&date='+date).then(v=>{if(!dead)D(asObj(v))}).catch(e=>{if(!dead)E(failure(e))}).finally(()=>{if(!dead)B(false)});const sources=[['tasks','/tasks?scope='+scope],['beats','/beats?work_date='+date],['expenses','/expenses?scope='+scope],['attendance','/attendance']];sources.forEach(([key,path])=>{if(!canViewModule(key,user))return;request(path).then(v=>{if(!dead)SX(old=>({...old,[key]:collection(v)}))}).catch(()=>{if(!dead)SI(old=>[...old,key])})});return()=>{dead=true}},[refreshId,date,role,user]);
 const summary=asObj(data?.current),employees=asObj(data?.employees),daily=asObj(data?.daily),tasks=extras.tasks||[],beats=extras.beats||[],expenses=extras.expenses||[],attendance=extras.attendance||[];const money=(v:unknown,paise=false)=>v==null?'—':Number.isFinite(Number(v))?(Number(v)/(paise?100:1)).toLocaleString('en-IN',{style:'currency',currency:'INR'}):'—';const count=(status:string)=>tasks.filter(t=>t.status===status).length;const eligible=tasks.filter(t=>t.status!=='cancelled').length;const percent=eligible?Math.round(count('completed')/eligible*100):null;const link=(id:string,label:string)=> canViewModule(id,user)&&<Link className="fs18-link" to={'/workspace/'+id}>{label}<ArrowRight size={15}/></Link>;
 return <div className="fs18-dashboard"><section className="fs18-hero"><div className="fs18-welcome"><div><span className="fs18-kicker fs-company-title">{companyName&&companyName+" · "}{phrase(role)} workspace</span><h1>Welcome back,<br/>{String(user?.name||'team member')}</h1><p>{personal?'Your field activity, assignments and progress.':role==='manager'?'Your team’s activity, assignments and performance.':'Your workforce, operations and business performance.'}</p></div><label className="fs18-date">Report date<input type="date" value={date} onChange={e=>SD(e.target.value||nowDate())}/></label></div><div className="fs-stats">{personal?<Stat label="Present days" value={daily.present_days} Icon={CalendarDays}/>:<Stat label={role==='manager'?'Team members':'Employees'} value={employees.total} Icon={Users}/>}<Stat label={personal?'Working now (self)':'Working now'} value={summary.working} Icon={Clock3}/><Stat label="Live locations" value={summary.live_locations} Icon={MapPin}/><Stat label="Open tasks" value={summary.open_tasks} Icon={ClipboardList}/></div></section><ErrorBox error={err}/>{busy&&<div className="fs-loading">Loading dashboard…</div>}{issues.length>0&&<div className="fs18-notice">Some previews could not load: {issues.map(phrase).join(', ')}. Open the module to retry.</div>}{data&&<div className="fs18-grid"><section className="fs-panel fs18-activity"><h2><CalendarDays/> Daily activity</h2><div className="fs-mini-stats">{[['Present days',daily.present_days],['Completed tasks',daily.tasks_completed],['Customer visits',daily.visits],['Distance (km)',daily.distance_m==null?null:(Number(daily.distance_m)/1000).toFixed(2)],['Expenses',money(daily.expense_total)],['Late days',daily.late_days]].map(([k,v])=><div key={String(k)}><span>{String(k)}</span><strong>{render(v)}</strong></div>)}</div></section>{canViewModule('tasks',user)&&<section className="fs-panel"><h2><ClipboardCheck/> Task overview</h2><div className="fs18-chart"><div className="fs18-ring" style={{background:`conic-gradient(#8b50ed ${percent??0}%, #e4e0f4 0)`}}><strong>{percent==null?'—':percent+'%'}</strong></div><div>{['completed','in_progress','pending'].map(status=><div className="fs18-legend" key={status}><span>{phrase(status)}</span><b>{extras.tasks?count(status):'—'}</b></div>)}<small>Loaded task page · excludes cancelled from completion rate</small></div></div>{link('tasks','View tasks')}</section>}{canViewModule('beats',user)&&<section className="fs-panel"><h2><RouteIcon/> Beat planning</h2>{beats.length?beats.slice(0,2).map((r,i)=><div className="fs18-listrow" key={i}><div><b>{render(r.name)}</b><small>{render(r.work_date)}</small></div><span>{render(r.completed_count)} / {render(r.stops_count)} stops</span></div>):<p className="fs-muted">{extras.beats?'No routes for this date.':'Route preview unavailable.'}</p>}{link('beats','View routes')}</section>}{canViewModule('attendance',user)&&<section className="fs-panel"><h2><Clock3/> Recent attendance</h2>{attendance.length?attendance.slice(0,2).map((r,i)=><div className="fs18-listrow" key={i}><div><small>Check in</small><Cell field="check_in_at" value={r.check_in_at}/></div><div><small>Check out</small><Cell field="check_out_at" value={r.check_out_at}/></div></div>):<p className="fs-muted">{extras.attendance?'No attendance records.':'Attendance preview unavailable.'}</p>}{link('attendance','Attendance history')}</section>}{canViewModule('tasks',user)&&<section className="fs-panel"><h2><ClipboardList/> {personal?'My tasks':'Task queue'}</h2>{tasks.slice(0,4).map((r,i)=><div className="fs18-listrow" key={i}><b>{render(r.title)}</b><Cell field="priority" value={r.priority}/><Cell field="status" value={r.status}/></div>)}{!tasks.length&&<p className="fs-muted">{extras.tasks?'No tasks found.':'Task preview unavailable.'}</p>}{link('tasks','View all tasks')}</section>}{canViewModule('expenses',user)&&<section className="fs-panel"><h2><Wallet/> Expenses</h2><div className="fs18-big">{money(daily.expense_total)}</div><small>Selected day total</small>{expenses.slice(0,2).map((r,i)=><div className="fs18-listrow" key={i}><b>{render(r.category)}</b><span>{money(r.amount)}</span><Cell field="status" value={r.status}/></div>)}{link('expenses','View expenses')}</section>}{canViewModule('sales',user)&&<section className="fs-panel fs18-wide"><h2><BarChart3/> Sales & targets</h2><div className="fs18-business">{[['Sales',money(daily.sales_paise,true)],['Collections',money(daily.collections_paise,true)],['Outstanding',money(daily.order_balance_paise,true)],['Orders',daily.order_count]].map(([k,v])=><div key={String(k)}><small>{String(k)}</small><strong>{render(v)}</strong></div>)}</div><div className="fs18-targets">{['sales_paise','collections_paise','visits'].map(k=>{const t=asObj(asObj(daily.targets)[k]);const v=t.achievement_percent;return <div key={k}><span>{phrase(k.replace('_paise',''))}</span><b>{v==null?'No goal':render(v)+'%'}</b><progress max={100} value={v==null?0:Math.max(0,Math.min(100,Number(v)))}/></div>})}</div>{link('targets','View targets')}</section>}</div>}</div>
}

function fieldsFor(op:Operation):Field[]{const found=[...op.fields];const add=(key:string,type='text',required=false)=>{if(!found.some(f=>f.key===key))found.push({key,type,required})};const id=op.id;
 if(id==='POST /tasks/{id}/complete'){add('otp','text');add('latitude','number');add('longitude','number');add('answers','json');}
 if(id==='POST /tasks/{id}/otp'){add('expires_minutes','number');}
 if(id==='POST /visits/{id}/check-out'){add('notes','textarea');add('outcome','textarea');}
 if(id==='PATCH /attendance/corrections/{id}'||id==='PATCH /leaves/{id}/review'||id==='PATCH /expenses/{id}/review'){add('status','select',true);add('review_note','textarea');}
 if(id==='POST /visits'){add('client_id','number',true);add('latitude','number');add('longitude','number');add('notes','textarea');add('outcome','textarea');}
 if(id==='POST /expenses'){add('category','text',true);add('expense_date','date',true);add('amount','number');add('description','textarea');add('vehicle','text');add('distance_km','number');}
 if(id==='POST /leaves'){add('leave_type','text',true);add('start_date','date',true);add('end_date','date',true);add('reason','textarea');}
 if(id==='POST /clients'){add('name','text',true);add('company','text');add('phone','text');add('email','email');add('address','textarea');add('notes','textarea');add('latitude','number');add('longitude','number');add('visit_radius_m','number');add('custom_fields','json');}
 if(id==='POST /attendance/{id}/corrections'){add('check_in_at','text',true);add('check_out_at','text',true);add('reason','textarea',true);}
 return found;
}
function paramFields(op:Operation){return Array.from(op.path.matchAll(/\{([a-zA-Z_]+)\}/g),x=>x[1]);}
const enumFields:Record<string,string[]>={role:['employee','manager','admin'],scope:['mine','team'],priority:['low','normal','high','urgent'],status:['pending','in_progress','completed','cancelled','approved','rejected','active','inactive'],outcome:['successful','unsuccessful','follow_up'],vehicle:['bike','car','other'],format:['csv','excel']};
const lookupPaths:Record<string,string>={assigned_to:'/employees',created_by:'/employees',reviewed_by:'/employees',user_id:'/employees',manager_id:'/employees',owner_id:'/employees',team_id:'/teams',client_id:'/clients',plan_id:'/client-plans',beat_id:'/beats',category_id:'/product-categories',product_id:'/products',geofence_id:'/locations/geofences',leave_type:'/leaves/policies',category:'/expenses/policies'};
const referenceLabel=(key:string)=>({assigned_to:'Assigned employee',created_by:'Created by',reviewed_by:'Reviewed by',user_id:'Employee',owner_id:'Owner',manager_id:'Manager',category_id:'Product category'}[key]||phrase(key.replace(/_ids?$/,'')));
const recordName=(r:R)=>String(r.name||r.title||r.full_name||r.reference||r.email||r.label||r.leave_type||r.category||[r.date||r.work_date,r.check_in_at].filter(Boolean).join(' · ')||'Unnamed record');
function useRecords(path:string){const [modules,setModules]=useState<string[]>([]);const {user}=useAuth();const [items,I]=useState<R[]>([]),[error,E]=useState(''),[busy,B]=useState(true);useEffect(()=>{let alive=true;I([]);E('');B(true);async function load(){try{let page=1;let all:R[]=[];while(true){const data=await request(path+'?page='+page+(scopeFor(path,user)?'&scope='+scopeFor(path,user):''));if(alive&&path==='/roles'&&page===1&&Array.isArray(asObj(data).modules))setModules(asObj(data).modules as string[]);all=all.concat(collection(data));if(page>=pages(data).last)break;page++;}if(alive)I(all);}catch(e){if(alive)E(failure(e));}finally{if(alive)B(false);}}if(path&&user&&allows(user,path))void load();else B(false);return()=>{alive=false}},[path,user]);return {items,error,busy,user,modules};}
function LookupInput({f,value,onChange,path}:{f:Field;value:string;onChange:(v:string)=>void;path:string}){const {items,error,busy,user}=useRecords(path);
 if(!allows(user,path))return <input type={f.key.endsWith('_id')?'number':'text'} required={f.required} value={value} onChange={e=>onChange(e.target.value)}/>;
 const key=f.key==='leave_type'?'leave_type':f.key==='category'?'category':'id';const choices=items.filter(r=>r[key]!=null&&(f.key!=='manager_id'||['admin','manager'].includes(String(r.role))));if(path==='/employees'&&user&&key==='id'&&f.key!=='manager_id'&&!choices.some(r=>String(r.id)===String(user.id)))choices.push(user);return <><select value={value} required={f.required} onChange={e=>onChange(e.target.value)}><option value="">{busy?'Loading options…':'Select '+referenceLabel(f.key).toLowerCase()}</option>{value&&!choices.some(r=>String(r[key])===value)&&<option value={value}>Selected record (name unavailable)</option>}{choices.map(r=><option key={String(r[key])} value={String(r[key])}>{recordName(r)}</option>)}</select>{error&&<small role="status">Unable to load all choices. {error}</small>}</>}
function ReferenceName({field,value}:{field:string;value:unknown}){const {items,busy,user}=useRecords(lookupPaths[field]);const r=items.find(r=>String(r.id)===String(value))||(lookupPaths[field]==='/employees'&&String(user?.id)===String(value)?user:null);return <>{r?recordName(r):busy?'Loading…':'Name unavailable'}</>}

function FieldInput({f,value,onChange}:{f:Field;value:string;onChange:(v:string)=>void}){const opts=f.options || (f.key in enumFields?enumFields[f.key]:null);
 return <label className="fs-field"><span>{referenceLabel(f.key)} {f.required&&<i aria-label="required">*</i>}</span>{lookupPaths[f.key]&&f.type!=='array'&&f.type!=='json'?<LookupInput f={f} value={value} onChange={onChange} path={lookupPaths[f.key]}/>:f.type==='boolean'?<select value={value} onChange={e=>onChange(e.target.value)}><option value="">Not specified</option><option value="true">Yes</option><option value="false">No</option></select>:opts?<><input list={'opts-'+f.key} required={f.required} value={value} placeholder="Select or enter backend-supported value" onChange={e=>onChange(e.target.value)}/><datalist id={'opts-'+f.key}>{opts.map(k=><option value={k} key={k}/>)}</datalist></>:['array','json','textarea'].includes(f.type)?<textarea required={f.required} rows={f.type==='textarea'?3:5} value={value} onChange={e=>onChange(e.target.value)} placeholder={f.type==='array'?'Enter a JSON array, e.g. []':f.type==='json'?'Enter a JSON object':'Enter '+phrase(f.key).toLowerCase()}/>:<input type={f.type==='month'?'month':f.type==='number'?'number':f.type==='date'?'date':f.type==='datetime-local'?'datetime-local':f.type==='password'?'password':f.type==='email'?'email':'text'} step={f.type==='number'?'any':undefined} required={f.required} value={value} onChange={e=>onChange(e.target.value)} placeholder={'Enter '+phrase(f.key).toLowerCase()}/> }</label>}
export function Registration(){
 const nav=useNavigate();
 const {user,loading}=useAuth();
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');

 const op=operations.find(item=>item.id==='POST /companies/register')!;
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(busy)return;
  const form=new FormData(e.currentTarget);
  const text=(key:string)=>String(form.get(key)??'');
  const body={
   company_name:text('company_name').trim(),admin_name:text('admin_name').trim(),
   email:text('email').trim(),password:text('password'),password_confirmation:text('password_confirmation')
  };
  if(!body.company_name||!body.admin_name)return setError('Enter both the company name and the admin name.');
  if(body.password.length<12||body.password.length>72)return setError('Use 12–72 characters for your password.');
  if(body.password!==body.password_confirmation)return setError('Passwords do not match.');
  setError('');setBusy(true);
  try{
   await request(op.path,op.method,body);
   nav('/login',{replace:true,state:{registered:true}});
  }catch(err){
   setError(err instanceof ApiError&&err.status===429?'Too many attempts. Wait a minute and try again.':failure(err));
  }finally{setBusy(false)}
 }
 if(loading)return <div className="fs-loading">Checking session…</div>;
 if(user)return <AuthLayout><div className="fs-auth-card">
  <h2>You’re signed in</h2><p>Sign out before registering another company.</p>
  <Link className="fs-btn fs-primary" to="/workspace">Return to workspace</Link>
 </div></AuthLayout>;
 return <AuthLayout><form className="fs-auth-card fs-company-signup" onSubmit={submit}>
  <span className="fs-eyebrow">GET STARTED</span>
  <h2>Register New Company</h2>
  <p>Create your company workspace. You’ll be its first administrator.</p>
  <label>Company name<input required name="company_name" autoComplete="organization" placeholder="Your company name" maxLength={160}/></label>
  <label>Admin name<input required name="admin_name" autoComplete="name" placeholder="Your full name" maxLength={160}/></label>
  <label>Email address<input required name="email" type="email" autoComplete="email" placeholder="you@company.com" maxLength={255}/></label>
  <RegistrationPassword/>
  <RegistrationPassword confirm/>
  <ErrorBox error={error}/>
  <button className="fs-btn fs-primary" disabled={busy}>{busy?'Registering…':'Register company'}<ArrowRight size={17}/></button>
  <Link className="fs-btn fs-secondary" to="/login">Back to sign in</Link>
 </form></AuthLayout>
}
function AddEmployeeDrawer({op,onClose,onDone}:{op:Operation;onClose:()=>void;onDone:()=>void}){
 const roles=useRecords('/roles');
 const [values,setValues]=useState<Record<string,string>>({role:'employee'});
 const [custom,setCustom]=useState('');
 const [show,setShow]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [created,setCreated]=useState<number>();
 const [assigned,setAssigned]=useState(false);
 const [done,setDone]=useState(false);
 const selected=roles.items.find(r=>String(r.id)===custom);
 function update(key:string,value:string){
  setValues(old=>({...old,[key]:value}));
  if(key==='role'&&value==='admin')setCustom('');
 }
 async function submit(e:React.FormEvent){
  e.preventDefault();
  if(busy||done)return;
  if(!created&&!window.confirm('Create this account?'))return;
  setBusy(true);setError('');
  let id=created;
  let linked=assigned;
  try{
   if(!id){
    const payload:R={};
    for(const f of fieldsFor(op)){
     const v=values[f.key];
     if(v)payload[f.key]=f.type==='number'?Number(v):v;
    }
    if(custom)payload.status='inactive';
    const result=asObj(await request(op.path,op.method,payload));
    id=Number(result.id);
    setCreated(id);
    update('password','');setShow(false);
   }
   if(custom){
    if(!id)throw Error('Could not identify the new account. Check Employees before continuing.');
    if(!linked){
     await request('/employees/'+id+'/custom-role','PUT',{custom_role_id:Number(custom)});
     linked=true;setAssigned(true);
    }
    await request('/employees/'+id,'PATCH',{status:'active'});
   }
   setDone(true);onDone();
  }catch(err){
   if(id)onDone();
   setError((id?(linked?'Role assigned. Activation could not be confirmed. ':'Account created inactive. Role assignment could not be confirmed. '):'')+failure(err));
  }finally{setBusy(false)}
 }
 return <div className="fs-drawer-backdrop"><section className="fs-drawer" role="dialog" aria-modal="true" aria-label={op.label}>
  <header><h2>{op.label}</h2><button type="button" className="fs-iconbutton" aria-label="Close" disabled={busy} onClick={onClose}><X size={18}/></button></header>
  <div className="fs-drawer-scroll">{done?<><p className="fs-success" role="status">{values.name} added successfully{selected?' with the '+String(selected.name)+' role':''}.</p><button className="fs-btn fs-primary" onClick={onClose}>Done</button></>:
   <form onSubmit={submit}>
    <fieldset className="fs-employee-fields" disabled={busy}>
     {!created&&fieldsFor(op).map(f=>{
      if(f.key==='password')return <div className="fs-password fs-field" key={f.key}>
       <label htmlFor="employee-password">Password (8–72 characters) *</label>
       <div><input id="employee-password" required minLength={8} maxLength={72} autoComplete="new-password" type={show?'text':'password'} value={values.password||''} onChange={e=>update('password',e.target.value)}/>
        <button type="button" aria-controls="employee-password" aria-label={show?'Hide password':'Show password'} onClick={()=>setShow(v=>!v)}>{show?<EyeOff size={19}/>:<Eye size={19}/>}</button></div>
      </div>;
      if(f.key==='role')return <label className="fs-field" key={f.key}>Role
       <select value={values.role} onChange={e=>update('role',e.target.value)}>
        <option value="employee">Employee</option><option value="manager">Manager</option><option value="admin">Admin</option>
       </select></label>;
      return <FieldInput key={f.key} f={f} value={values[f.key]||''} onChange={v=>update(f.key,v)}/>;
     })}
     {values.role!=='admin'&&<>
      <label className="fs-field">Custom Role (optional)
       <select value={custom} disabled={roles.busy||assigned} required={!!created} onChange={e=>setCustom(e.target.value)}>
        <option value="" disabled={!!created}>{roles.busy?'Loading roles…':'Use default access'}</option>
        {roles.items.map(r=><option key={String(r.id)} value={String(r.id)}>{String(r.name)}</option>)}
       </select>
      </label>
      {roles.error?<small role="alert">Could not load custom roles. Reopen the form to try again.</small>:
       !roles.busy&&!roles.items.length?<small>No custom roles yet. Create one under Custom Roles.</small>:null}
      {selected&&Array.isArray(selected.permissions)&&<PermissionSummary permissions={selected.permissions}/>}
     </>}
     <ErrorBox error={error}/>
     <button type="submit" disabled={values.role!=='admin'&&roles.busy} className="fs-btn fs-primary">{busy?'Saving…':created?assigned?'Retry activation':'Retry role assignment':'Add Employee'}</button>
    </fieldset>
   </form>}
  </div>
 </section></div>;
}
function RoleDrawer(props:{op:Operation;entity?:R;onClose:()=>void;onDone:()=>void}){
 const roles=useRecords('/roles');
 const people=useRecords(props.op.path.includes('{user}')?'/employees':'');
 return <RoleEditor {...props} roles={roles} people={people}/>;
}
function OperationDrawer({op,entity,onClose,onDone}:{op:Operation;entity?:R;onClose:()=>void;onDone:()=>void}){const [query,Q]=useState<Record<string,string>>({}),[vars,V]=useState<Record<string,string>>({}),[body,B]=useState<Record<string,string>>({}),[files,F]=useState<Record<string,File>>({}),[result,R]=useState<unknown>(null),[err,E]=useState(''),[busy,U]=useState(false),[done,S]=useState(false),[fieldErrors,FE]=useState<Record<string,string[]>>({});
 const [location,setLocation]=useState<Position|null>(null);
 const [gpsBusy,setGpsBusy]=useState(false);
 const {user}=useAuth();const entryFields=fieldsFor(op);
 const hasLocation=entryFields.some(f=>f.key==='latitude');
 const editable=op.module==='clients'||op.module==='geofences';
 const auto=hasLocation&&!editable&&op.module!=='tasks';
 const required=auto||entryFields.some(f=>f.key==='latitude'&&f.required)||Number(body.visit_radius_m)>0;
 const visibleFields=entryFields.filter(f=>!hasLocation||!['latitude','longitude','accuracy_m'].includes(f.key));
 const isShift=op.id==='POST /attendance/shifts';
 const editingSite=op.id==='PATCH /locations/geofences/{id}';
 const sites=useRecords(editingSite?'/locations/geofences':'');
 const site=sites.items.find(r=>String(r.id)===vars.id);
 useEffect(()=>{
   if(!editingSite)return;
   setGpsBusy(false);
   setLocation(site?point(site):null);
   B(site?Object.fromEntries(['name','address','radius_m','site_type','site_group'].map(k=>[k,String(site[k]??'')])):{});
 },[editingSite,site,vars.id]);
 useEffect(()=>{Q(Object.fromEntries(op.query.map(f=>[f.key, f.type==='date'&&!['leads','audit-logs'].includes(op.module)?nowDate():f.key==='scope'&&scopeFor(op.path,user)?scopeFor(op.path,user):f.key==='timezone'?'Asia/Kolkata':f.key==='year'?String(new Date().getFullYear()):f.key==='period'?'daily':''])));V(Object.fromEntries(paramFields(op).map(k=>[k,entity?.id!=null?String(entity.id):''])));B({});F({});R(null);E('');S(false)},[op,entity]);
 async function execute(e:React.FormEvent){e.preventDefault();E('');FE({});S(false);R(null);U(true);try{if(editingSite&&!site)throw Error('Select an existing site.');if(gpsBusy||required&&!location)throw Error(editable?'Choose a location first.':'Capture your current GPS location first.');
 if(isShift&&shiftTimes(body).error)throw Error(shiftTimes(body).error);if(op.method!=='GET'&&!window.confirm(`Confirm ${op.label}?`))return;
 let path=op.path.replace(/\{([a-zA-Z_]+)\}/g,(_,key)=>{if(!vars[key])throw Error('A resource ID is required');return encodeURIComponent(vars[key])});const qs=new URLSearchParams();Object.entries(query).forEach(([k,v])=>{if(v.trim())qs.set(k,v)});if(qs.toString())path+='?'+qs.toString();
 let payload:R={};for(const f of visibleFields){const v=body[f.key];if(v===undefined||v.trim()==='')continue;
  if(f.type==='nullable'){
   if(v.trim()==='null')payload[f.key]=null;
   else if(/^\d+$/.test(v.trim())&&Number.isSafeInteger(Number(v)))payload[f.key]=Number(v);
   else throw Error('Enter a whole number or null for '+phrase(f.key));
  }
  else if(['array','json'].includes(f.type)){try{payload[f.key]=JSON.parse(v);}catch{throw Error(`${phrase(f.key)} must contain valid JSON.`)}}
  else if(f.type==='number'){const n=Number(v);if(!Number.isFinite(n))throw Error(`Invalid number for ${phrase(f.key)}.`);payload[f.key]=n;}
  else if(f.type==='boolean')payload[f.key]=v==='true';
  else payload[f.key]=v;
 }
 if(editingSite&&site?.address&&!body.address?.trim())payload.address=null;
 if(hasLocation&&location){
   let fix=location;
   if(auto&&Date.now()-(fix.captured||0)>60000){
     fix=await currentPosition();
     setLocation(fix);
   }
   payload.latitude=fix.lat;
   payload.longitude=fix.lng;
   if(op.path==='/locations')payload.accuracy_m=fix.accuracy;
 }
 if(op.path==='/leads/{id}/follow-ups')payload.next_follow_up??=null;
 for(const key of ['permissions','expense_ids']){
  if(key in payload&&!Array.isArray(payload[key]))throw Error(phrase(key)+' must be a JSON array.');
 }
 const isDownload=op.download;
 const submitted=op.method==='GET'||['/travel/{id}/cancel','/leads/{id}/convert'].includes(op.path)?undefined:op.files.length?toFormData(payload,files):payload;
 const data=await request(path,op.method,submitted,isDownload);
 if(isDownload){const d=asObj(data);const blob=d.blob;if(!(blob instanceof Blob))throw Error('Download response unavailable');const filename=String(d.filename||`${op.module}-${new Date().toISOString().slice(0,10)}${path.includes('excel')?'.xml':path.includes('photos')||path.includes('photo')?'.jpg':'.csv'}`);downloadFile(blob,filename);S(true);}
 else {R(data);S(true);if(op.id==='PATCH /company')window.dispatchEvent(new Event('fieldsphere:company-updated'));if(op.method!=='GET')onDone();}
 }catch(e){E(failure(e));if(e instanceof ApiError){FE(e.fields);if(e.status===409&&op.module==='payroll')onDone()}}finally{U(false)}}
 return <div className="fs-drawer-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><section className="fs-drawer" role="dialog" aria-modal="true" aria-label={op.label}><header><div><span className="fs-eyebrow">WORKSPACE ACTION</span><h2>{op.label}</h2></div><IconButton label="Close form" onClick={onClose}><X/></IconButton></header><div className="fs-drawer-scroll"><div className="fs-info-note"><ShieldCheck size={18}/><span>Changes are sent to your real Laravel backend. No simulated response will be generated.</span></div><form onSubmit={execute} className="fs-operation-form">
 {editingSite?<label className="fs-field"><span>Select site *</span>
   <select value={vars.id||''} required disabled={sites.busy} onChange={e=>V({id:e.target.value})}>
     <option value="">{sites.busy?'Loading sites…':'Choose site'}</option>
     {sites.items.map(r=><option key={String(r.id)} value={String(r.id)}>{recordName(r)}</option>)}
   </select><ErrorBox error={sites.error}/>
 </label>:paramFields(op).map(key=>{const path=op.path.split('/{')[0];const listPath=path==='/attendance/shifts'?'/attendance/shifts':path==='/attendance/corrections'?'/attendance/corrections':path;return <label className="fs-field" key={key}><span>Select {key==='user'?'employee':phrase(op.module)} *</span><LookupInput f={{key,type:'number',required:true}} path={listPath} value={vars[key]||''} onChange={v=>V(s=>({...s,[key]:v}))}/></label>})}
 {op.query.map(f=><FieldInput key={'q'+f.key} f={f} value={query[f.key]||''} onChange={v=>Q(s=>({...s,[f.key]:v}))}/>)}
 {visibleFields.filter(f=>!hasLocation||f.key!=='address').map(f=><div key={f.key}>{isShift&&['start','end','full_minutes','half_minutes'].includes(f.key)?
 <ShiftField field={f.key} values={body} update={v=>B(s=>({...s,[f.key]:v}))}/>:
 <FieldInput f={f} value={body[f.key]||''} onChange={v=>B(s=>({...s,[f.key]:v}))}/>}{fieldErrors[f.key]?.map(msg=><small role="alert" className="fs-field-error" key={msg}>{msg}</small>)}</div>)}
 {op.files.map(k=><label className="fs-field" key={k}><span>Attach {phrase(k)}</span><input type="file" accept={k==='photo'||k==='proof'?'image/png,image/jpeg':undefined} onChange={e=>{const f=e.target.files?.[0];F(o=>{const next={...o};if(f)next[k]=f;else delete next[k];return next})}}/></label>)}
 {hasLocation&&(!editingSite||site)&&<LocationField key={editingSite?vars.id:op.id} punch={op.path==='/attendance/check-out'?'Check-out':op.path==='/attendance/check-in'?'Check-in':undefined} editable={editable} auto={auto} value={location}
   radius={Number(body.radius_m||body.visit_radius_m||0)}
   onChange={next=>{
     setLocation(next);
     if(editable&&next)B(previous=>{
       // Preserve an address typed while a reverse lookup was in flight.
       if(editingSite&&previous.address)return previous;
       if(previous.address&&previous.address!==location?.address)return previous;
       if(next.source==='geoapify'&&Number(next.distance)>150)return previous;
       return {...previous,address:next.address};
     });
   }} onBusy={setGpsBusy}/>}
 {hasLocation&&visibleFields.filter(f=>f.key==='address').map(f=><div key={f.key}>
   <FieldInput f={f} value={body.address||''} onChange={address=>B(prev=>({...prev,address}))}/>
   {fieldErrors.address?.map(msg=><small role="alert" key={msg}>{msg}</small>)}
 </div>)}
 <ErrorBox error={err}/><div className="fs-form-bottom"><button disabled={busy||gpsBusy||(editingSite&&!site)||(required&&!location)} className="fs-btn fs-primary" type="submit">{busy?'Contacting backend…':op.download?'Download file':op.method==='GET'?'Load records':'Save changes'}<ArrowRight size={17}/></button></div></form>
 {done&&<div className="fs-success"><Check size={17}/>{op.download?'File downloaded':op.method==='GET'?'Response loaded from Laravel':'Action completed by Laravel'}</div>}
 {done&&!op.download&&<div className="fs-operation-response"><h3>Result</h3>{op.id==='GET /roles'&&<RecordDetails record={{modules:asObj(result).modules}}/>}<DataTable value={result}/></div>}
 </div></section></div>}

function ActualMap({records,mode}:{records:R[];mode:'locations'|'clients'|'geofences'|'history'}){const el=useRef<HTMLDivElement>(null);const [notice,N]=useState('');useEffect(()=>{if(!el.current)return;N('');let disposed=false;let cleanup:()=>void=()=>{};
 import('leaflet').then(L=>{if(disposed||!el.current)return;const map=L.map(el.current,{scrollWheelZoom:false}).setView([20.5937,78.9629],4);const resize=new ResizeObserver(()=>map.invalidateSize({pan:false}));
 resize.observe(el.current);
 cleanup=()=>{resize.disconnect();map.remove()};L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors · <a href="https://www.geonames.org/">GeoNames</a> CC BY 4.0'}).on('tileerror',()=>{if(!disposed)N('Map tiles could not load. Check your network connection.')}).addTo(map);const positions:Array<[number,number]>=[];
 for(const row of records){const source=mode==='locations'&&row.location?asObj(row.location):row;const lat=Number(source.latitude??source.lat);const lng=Number(source.longitude??source.lng);if((source.latitude??source.lat)==null||(source.longitude??source.lng)==null||!Number.isFinite(lat)||!Number.isFinite(lng)||!(-90<=lat&&lat<=90&&-180<=lng&&lng<=180))continue;positions.push([lat,lng]);const point=L.latLng(lat,lng);const icon=L.divIcon({className:'fs-map-pin',html:'<span aria-hidden="true"></span>',iconSize:[22,22],iconAnchor:[11,11]});const popup=document.createElement('div');
 const title=document.createElement('strong');
 title.textContent=String(row.name||source.name||'Recorded location');
 const locality=document.createElement('div');
 locality.textContent='Finding location…';
 popup.append(title,locality);
 L.marker(point,{icon}).addTo(map).bindPopup(popup).on('popupopen',()=>{
  const address=String(source.address||source.location_name||row.address||'');
  if(address&&mode!=='locations'&&mode!=='history'){locality.textContent=address===title.textContent?'':address;return}
  if(locality.dataset.loaded)return;
  locality.dataset.loaded='true';
  lookup('reverse',{lat,lng,address}).then(result=>{
    locality.textContent=locationText(result);
  }).catch(()=>placeName({lat,lng,address}).then(name=>{locality.textContent=name})
    .catch(()=>{locality.textContent='Location unavailable'}));
 });
 if(mode==='geofences'){const radius=Number(source.radius_m);if(Number.isFinite(radius)&&radius>0)L.circle(point,{radius,color:'#6558f5',fillOpacity:.08}).addTo(map);}}
 if(mode==='history'&&positions.length>1)L.polyline(positions,{color:'#6558f5',weight:4}).addTo(map);
 if(positions.length){if(positions.length===1)map.setView(positions[0],mode==='locations'?17:13);else map.fitBounds(L.latLngBounds(positions),{padding:[26,26],maxZoom:18});}else if(mode!=='locations')N('No coordinates available in the backend response.');
 }).catch(e=>N(failure(e)));return()=>{disposed=true;cleanup()};},[records,mode]);return <div className="fs-map-frame"><div ref={el} className="fs-live-map" aria-label="Map of actual backend locations"/>{notice&&<p className="fs-map-note">{notice}</p>}</div>}
function LocationSharing({onActivity,checkedIn,seconds}:{onActivity:()=>void;checkedIn:boolean|null;seconds:number}){
 const [sample,setSample]=useState<Position|null>(null);
 const [enabled,setEnabled]=useState(false);
 const [message,setMessage]=useState('');
 const [count,setCount]=useState(0);
 const refresh=useRef(onActivity);
 refresh.current=onActivity;
 useEffect(()=>{
   if(checkedIn===false){setEnabled(false);setSample(null);setMessage('')}
   if(!checkedIn||!enabled)return;
   let stopped=false;
   let timer:number|undefined;
   async function ping(){
     setMessage('Getting your current GPS position…');
     try{
       const fix=await currentPosition();
       if(stopped)return;
       await request('/locations','POST',{latitude:fix.lat,longitude:fix.lng,accuracy_m:fix.accuracy});
       if(stopped)return;
       setSample(fix);
       setCount(c=>c+1);
       setMessage('GPS shared at '+new Date().toLocaleTimeString());
       refresh.current();
     }catch(error){
       if(stopped)return;
       setMessage(failure(error));
       if(error instanceof ApiError&&error.status===409)refresh.current();
       if(!(error instanceof ApiError)||[401,403].includes(error.status)){
         setEnabled(false);
         return;
       }
     }
     // Measure from completion so latency cannot put two samples inside one interval.
     if(!stopped)timer=window.setTimeout(ping,seconds*1000);
   }
   void ping();
   return ()=>{stopped=true;window.clearTimeout(timer)};
 },[enabled,checkedIn,seconds]);
 return <div className="fs-sharing">
   <div><h3>Share my location while on duty</h3>
     <p>Check in, allow location access and keep Live Tracking open. Your manager and company admins can see your shared position.</p>
     <span className="fs-small-note">Update interval: {seconds} seconds · Submitted this session: {count}</span>
   </div>
   <div><button className={'fs-btn '+(enabled?'fs-secondary':'fs-primary')} disabled={!checkedIn&&!enabled}
     onClick={()=>{setSample(null);setMessage('');setEnabled(!enabled)}}>
     {enabled?'Stop GPS sharing':'Start GPS sharing'}<Navigation size={17}/></button>
     {checkedIn===false&&<Link className="fs-text-btn" to="/workspace/attendance">Check in to enable GPS sharing</Link>}
   </div>
   {enabled&&sample&&<Address position={sample}/>}
   {message&&<p className="fs-sharing-message" role="status">{message}</p>}
 </div>
}
function CustomerMap(){const [rows,R]=useState<R[]>([]),[error,E]=useState(''),[busy,B]=useState(true),[page,P]=useState(1),[last,L]=useState(1);
 useEffect(()=>{let cancelled=false;B(true);request('/clients/map?page='+page).then(v=>{if(cancelled)return;R(collection(v));L(pages(v).last)}).catch(e=>{if(!cancelled){R([]);L(1);E(failure(e))}}).finally(()=>{if(!cancelled)B(false)});return()=>{cancelled=true}},[page]);
 return <section className="fs-panel"><div className="fs-panel-head"><div><h2>Customer territory map</h2><p>Real customer coordinates from <code>GET /clients/map</code> — page {page} of {last}.</p></div></div><ErrorBox error={error}/>{busy?<div className="fs-loading">Loading customer coordinates…</div>:<ActualMap mode="clients" records={rows}/>}<div className="fs-pagination"><button disabled={page===1} onClick={()=>P(p=>p-1)} aria-label="Previous customer map page"><ChevronLeft/></button><button disabled={page>=last} onClick={()=>P(p=>p+1)} aria-label="Next customer map page"><ChevronRight/></button></div></section>}
function RouteHistory(){const [date,D]=useState(nowDate()),[userId,U]=useState(''),[data,R]=useState<unknown>(null),[err,E]=useState(''),[busy,B]=useState(false),[play,P]=useState(false),[position,S]=useState(0);const history=collection(asObj(data).timeline);const visible=play?history.slice(0,Math.max(1,position)):history;
 useEffect(()=>{if(!play||!history.length)return;const t=window.setInterval(()=>S(v=>{if(v>=history.length){P(false);return history.length;}return v+1}),700);return()=>window.clearInterval(t)},[play,history.length]);
 async function load(e:React.FormEvent){e.preventDefault();P(false);S(0);B(true);E('');const query=new URLSearchParams({date,timezone:'Asia/Kolkata'});if(userId.trim())query.set('user_id',userId.trim());try{R(await request('/locations/history?'+query));}catch(e){E(failure(e))}finally{B(false)}}
 return <section className="fs-panel"><div className="fs-panel-head"><div><h2>GPS route history and playback</h2><p>Route samples and daily distance come from <code>GET /locations/history</code>.</p></div></div><form className="fs-history-form" onSubmit={load}><label>Day<input type="date" value={date} required onChange={e=>D(e.target.value)}/></label><label>User ID (leave blank for yourself)<input type="number" min="1" value={userId} onChange={e=>U(e.target.value)}/></label><button className="fs-btn fs-primary" disabled={busy}>{busy?'Loading…':'Load route'}<ArrowRight size={17}/></button></form><ErrorBox error={err}/>{data!=null&&<><div className="fs-route-stats"><span>Recorded distance: <strong>{(Number(asObj(data).distance_m||0)/1000).toFixed(2)} km</strong></span><span>GPS samples: <strong>{history.length}</strong></span>{history.length>1&&<button className="fs-btn fs-secondary" onClick={()=>{if(!play)S(1);P(!play)}}>{play?'Pause playback':'Play route'} <Navigation size={17}/></button>}</div><ActualMap mode="history" records={visible}/><DataTable value={asObj(data).timeline}/></>}</section>}
const defaultPath=(mod:string):string=>{const p=modulePrimary[mod]||'/dashboard';const qs=new URLSearchParams();if(mod==='targets'){qs.set('period','daily');qs.set('date',nowDate())}if(mod==='shifts'||mod==='reports'||mod==='sales'){qs.set('from',nowDate());qs.set('to',nowDate())}if(mod==='tracking'||mod==='attendance'||mod==='tasks'||mod==='clients')qs.set('page','1');return p+(qs.size?'?'+qs:'');};
function ModulePage({module,refreshId,onRefresh}:{module:string;refreshId:number;onRefresh:()=>void}){const {user}=useAuth();const role=roleOf(user);const [value,V]=useState<unknown>(null),[busy,B]=useState(false),[error,E]=useState(''),[search,S]=useState(''),[selected,A]=useState<Operation|null>(null),[entity,T]=useState<R|undefined>(undefined),[page,P]=useState(1),[detail,D]=useState<R|null>(null),[date,DateState]=useState(nowDate()),[period,Period]=useState('daily');const accessible=operations.filter(op=>op.module===module && canUse(user,op));const primary=modulePrimary[module];const read=accessible.find(op=>op.method==='GET'&&op.path===primary);
 const [attendanceUser,setAttendanceUser]=useState('');
 const teamAttendance=module==='attendance'&&['admin','manager'].includes(role)&&allows(user,'/employees');
 const alertSearch=useLocation().search;
 useEffect(()=>{
  const params=new URLSearchParams(alertSearch);
  const id=params.get('record_id'), owner=params.get('user_id');
  if(!read||!id||!/^\d+$/.test(id))return;
  let path='';
  if(['tasks','leaves','expenses'].includes(module))path=primary+'/'+id;
  else if(owner&&/^\d+$/.test(owner)){
   if(module==='attendance')path='/attendance?user_id='+owner;
   if(module==='tracking')path='/locations/history?user_id='+owner+'&date='+nowDate()+'&timezone=Asia/Kolkata';
  }
  if(!path)return;
  let active=true;
  request(path).then(value=>{
    if(!active)return;
    const rows=collection(value);
    const match=rows.find(row=>String(row.id)===id);
    D(match||asObj(value));
  }).catch(error=>{if(active)E(failure(error))});
  return ()=>{active=false};
 },[alertSearch,module,primary,read]);
 const title=navItems.find(a=>a[0]===module)?.[1]||phrase(module);
 useEffect(()=>{S('');P(1);D(null);A(null)},[module]);
 useEffect(()=>{if(!read)return;let cancelled=false;B(true);E('');const path=defaultPath(module);const u=new URL(path,'https://fieldsphere.invalid');const scope=scopeFor(primary,user);if(scope)u.searchParams.set('scope',scope);if(teamAttendance&&attendanceUser)u.searchParams.set('user_id',attendanceUser);if(page>1)u.searchParams.set('page',String(page));if(module==='reports'||module==='shifts'||module==='sales'){u.searchParams.set('from',date);u.searchParams.set('to',date)}if(module==='targets'){u.searchParams.set('period',period);u.searchParams.set('date',date)}if(module==='beats')u.searchParams.set('work_date',date);if(module==='site-stays')u.searchParams.set('date',date);const full=u.pathname+u.search;request(full).then(r=>{if(!cancelled)V(r)}).catch(e=>{if(!cancelled){V(null);E(failure(e))}}).finally(()=>{if(!cancelled)B(false)});return()=>{cancelled=true}},[module,page,refreshId,date,period,read?.id,teamAttendance,attendanceUser]);
 const rows=useMemo(()=>collection(value),[value]);
 const liveRows=useMemo(()=>module==='tracking'?rows.filter(row=>point(asObj(row.location))):[],[module,rows]);
 const p=pages(value);
 const [checkedIn,setCheckedIn]=useState<boolean|null>(null);
 const [seconds,setSeconds]=useState(60);
 const [settingsError,setSettingsError]=useState('');
 const refreshTracking=useRef(onRefresh);
 refreshTracking.current=onRefresh;
 useEffect(()=>{
   if(module!=='tracking'||!read)return;
   const controller=new AbortController();
   request('/locations/settings','GET',undefined,false,controller.signal).then(response=>{
     if(controller.signal.aborted)return;
     const settings=asObj(response);
     setSeconds(Math.max(15,Number(settings.location_interval_seconds)||60));
     setCheckedIn(Boolean(settings.checked_in));
     setSettingsError('');
   }).catch(error=>{
     if(controller.signal.aborted)return;
     setCheckedIn(null);
     setSettingsError(failure(error));
   });
   return ()=>controller.abort();
 },[module,read,refreshId]);
 useEffect(()=>{
   if(module!=='tracking'||!read)return;
   const refresh=()=>refreshTracking.current();
   const timer=window.setInterval(refresh,seconds*1000);
   window.addEventListener('focus',refresh);
   return ()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh)};
 },[module,seconds,read]);
 return <><div className="fs-section-head"><div><span className="fs-eyebrow">LIVE / {role.toUpperCase()}</span><h1>{title}</h1><p>{moduleInfo[module]}</p></div><div className="fs-page-actions"><button className="fs-btn fs-secondary" onClick={onRefresh} disabled={busy}><RefreshCw size={17}/>Refresh</button>{accessible.filter(x=>x.method==='POST'&&!x.path.includes('{')).slice(0,module==='attendance'?2:1).map(op=><button className="fs-btn fs-primary" key={op.id} onClick={()=>{A(op);T(undefined)}}><Plus size={17}/>{op.label}</button>)}</div></div>
 {module==='tracking'&&read&&<>
   <ErrorBox error={settingsError}/>
   {allows(user,'/locations','POST')&&<LocationSharing checkedIn={checkedIn} seconds={seconds} onActivity={onRefresh}/>}
   <section className="fs-panel fs-on-shift">
     <div className="fs-panel-head"><div><h2>{role==='employee'?'My live location':'On-shift map'}</h2>
       <p role="status">{error?'Could not load live locations. Try Refresh.':busy&&!value?'Looking for GPS updates…':
         liveRows.length?liveRows.length+' active on this page · Refreshes every '+seconds+' seconds':
         'No recent GPS points on this page. Check-in alone does not start GPS sharing. Points expire after '+seconds*2+' seconds or at checkout.'}</p>
     </div></div>
     <ActualMap records={liveRows} mode="locations"/>
   </section>
 </>}
 {module==='targets'&&<label className="fs-date-filter">Period <select value={period} onChange={e=>{Period(e.target.value);P(1)}}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label>}{(['reports','shifts','sales','targets','beats','site-stays'].includes(module))&&<label className="fs-date-filter">Date <input type="date" value={date} onChange={e=>{DateState(e.target.value);P(1)}}/></label>}
 {teamAttendance&&<label className="fs-field fs-attendance-user"><span>View attendance · punches always use your own account</span>
   <LookupInput f={{key:'user_id',type:'number',required:false}} path="/employees" value={attendanceUser}
     onChange={id=>{setAttendanceUser(id);P(1);S('');V(null);D(null)}}/>
 </label>}
 {module==='attendance'&&!busy&&!error&&<AttendanceMap rows={rows}/>}
 <div className="fs-panel fs-record-panel"><div className="fs-panel-head fs-list-head"><div><h2>{module==='tracking'?'Active location records':module==='company'?'Company information':title+' records'}</h2><p>Browse and manage your records.</p></div><label className="fs-search"><Search size={17}/><input value={search} onChange={e=>S(e.target.value)} placeholder="Search displayed records"/></label></div><ErrorBox error={error}/>{busy?<div className="fs-loading">Loading from backend…</div>:!error?<DataTable value={value} search={search} module={module} onSelect={r=>{D(r);const op=accessible.find(o=>o.method==='GET'&&o.path===primary+'/{id}');if(op&&r.id!=null)request(op.path.replace('{id}',encodeURIComponent(String(r.id)))).then(v=>D(old=>old?.id===r.id?{id:r.id,...asObj(v)}:old)).catch(e=>E(failure(e)))}}/>:null}
 {!busy&&p.last>1&&<div className="fs-pagination"><span>Page {p.page} of {p.last} · {p.total} records</span><button disabled={page<=1} onClick={()=>P(page-1)} aria-label="Previous page"><ChevronLeft/></button><button disabled={page>=p.last} onClick={()=>P(page+1)} aria-label="Next page"><ChevronRight/></button></div>}</div>
 {module==='tracking'&&role!=='employee'&&<RouteHistory/>}{module==='clients'&&<CustomerMap/>}
 {module==='geofences'&&role!=='employee'&&<div className="fs-panel"><div className="fs-panel-head"><h2>Coverage boundaries</h2><p>Only points returned by Laravel are displayed.</p></div><ActualMap records={rows} mode="geofences"/></div>}
 {detail&&<div className="fs-drawer-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)D(null)}}><section className="fs-drawer fs-record-drawer" role="dialog" aria-modal="true" aria-label="Record details"><header><h2>{render(detail.name??detail.title??'Record details')}</h2><IconButton onClick={()=>D(null)} label="Close details"><X size={18}/></IconButton></header><div className="fs-drawer-scroll">{module==='attendance'&&<AttendanceMap rows={[detail]}/>}<RecordDetails record={detail}/>{module==='tasks'&&allows(user,'/tasks','POST')&&String(detail.assigned_to)===String(user?.id)&&['pending','in_progress'].includes(String(detail.status))&&<TaskCompletion key={String(detail.id)} task={detail} onDone={()=>{D(null);onRefresh()}}/>}<div className="fs-selected-actions">{accessible.filter(op=>op.path.includes('{id}')).map(op=><button className="fs-btn fs-secondary" key={op.id} onClick={()=>{A(op);T(detail);D(null)}}>{op.label}<ArrowUpRight size={16}/></button>)}</div>{module==='clients'&&<ActualMap records={[detail]} mode="clients"/>}</div></section></div>}
 <div className="fs-panel fs-action-panel"><div className="fs-panel-head"><div><h2>Tools and actions</h2><p>Manage records and access additional tools for this module.</p></div></div><div className="fs-operation-grid">{accessible.filter(op=>op.id!=='GET /roles').map(op=><button type="button" key={op.id} onClick={()=>{A(op);T(undefined)}} className="fs-action-card"><strong>{op.label}</strong><small>{op.download?'Download file':op.method==='GET'?'View records':'Manage records'}</small><ArrowUpRight className="fs-action-arrow" size={17}/></button>)}</div>{!accessible.length&&<Empty text="No documented operations for this role."/>}</div>
 {selected&&module==='roles'&&<RoleDrawer key={selected.id} op={selected} entity={entity} onClose={()=>A(null)} onDone={onRefresh}/>}
 {selected?.id==='POST /employees'&&<AddEmployeeDrawer op={selected} onClose={()=>A(null)} onDone={onRefresh}/>}
 {selected&&selected.id!=='POST /employees'&&module!=='roles'&&<OperationDrawer key={selected.id} op={selected} entity={entity} onClose={()=>A(null)} onDone={onRefresh}/>}
 </>}
function Sidebar({open,onClose,role}:{open:boolean;onClose:()=>void;role:string}){const {module}=useParams();const {user,signOut,companyName}=useAuth();const nav=useNavigate();const current=module||(canViewModule('overview',user)?'overview':'permissions');const available=navItems.filter(([id])=>canViewModule(id,user));
 return <><button className={'fs-sidebar-shade '+(open?'is-open':'')} aria-label="Close navigation" onClick={onClose}/><aside className={'fs-sidebar '+(open?'is-open':'')}><div className="fs-sidebar-logo"><Brand/><IconButton label="Close sidebar" onClick={onClose} className="fs-sidebar-close"><X size={20}/></IconButton></div><div className="fs-workspace-label">{companyName&&<strong className="fs-company-name" title={companyName}>{companyName}</strong>}{role.toUpperCase()} WORKSPACE</div><nav aria-label="Workspace navigation">{groups.map(group=><React.Fragment key={group.name}><div className="fs18-navgroup">{group.name}</div>{group.ids.map(id=>available.find(x=>x[0]===id)).filter((x):x is typeof available[number]=>!!x).map(([id,name,Icon])=><Link className={'fs-navitem '+(current===id?'is-active':'')} to={id==='overview'?'/workspace':'/workspace/'+id} key={id} onClick={onClose}><Icon size={19}/><span>{name}</span>{current===id&&<span className="fs-nav-active-dot"/>}</Link>)}</React.Fragment>)}</nav><div className="fs-sidebar-bottom"><div className="fs-sidebar-user"><span>{String(user?.name||'').slice(0,1).toUpperCase()}</span><div><strong>{String(user?.name||'Account')}</strong><small>{role}</small></div></div><button className="fs-navitem fs-logout" onClick={async()=>{await signOut();nav('/login')}}><LogOut size={19}/>Sign out</button></div></aside></>}
export function Workspace(){const {user,loading}=useAuth();const nav=useNavigate();const loc=useLocation();const {module}=useParams();const [mobile,M]=useState(false),[refreshId,R]=useState(0);const role=roleOf(user);useEffect(()=>{M(false)},[loc.pathname]);useEffect(()=>{if(!loading&&!user)nav('/login',{replace:true,state:{from:loc.pathname+loc.search}})},[loading,user,nav]);if(loading)return <div className="fs-loading-screen"><span className="fs-mark"><Layers/></span><h2>Connecting to your workspace</h2><p>Checking your backend session…</p></div>;if(!user)return null;const current=module||(canViewModule('overview',user)?'overview':'permissions');const valid=navItems.some(x=>x[0]===current)&&canViewModule(current,user);return <div className="fs-app"><Sidebar open={mobile} onClose={()=>M(false)} role={role}/><div className="fs-main"><header className="fs-topbar"><IconButton onClick={()=>M(true)} label="Open workspace navigation" className="fs-sidebar-toggle"><Menu size={21}/></IconButton><div className="fs-breadcrumb"><span>Workspace</span><ChevronRight size={14}/><strong>{navItems.find(x=>x[0]===current)?.[1]||'Overview'}</strong></div><div className="fs-top-actions">{allows(user,'/push/device','PUT')&&<PushControl key={String(user.id)}/>}<span className="fs-connected"><span className="fs-live-dot"/> Live data mode</span><Link to="/" title="Public website"><Globe2 size={18}/></Link><span className="fs-profile-name">{String(user.name||role)}</span><div className="fs-user-avatar" title={String(user.name||role)}>{String(user.name||role).slice(0,1).toUpperCase()}</div></div></header><main className="fs-page" id="content">{valid?(current==='overview'?<Dashboard refreshId={refreshId}/>:<ModulePage key={current+loc.search+JSON.stringify(user.grants)} module={current} refreshId={refreshId} onRefresh={()=>{if(current==='permissions')window.dispatchEvent(new Event('fieldsphere:refresh-access'));R(x=>x+1)}}/>):<div className="fs-panel"><h2>Module unavailable</h2><p>No backend operations are available to your account for this module.</p><Link className="fs-btn fs-primary" to="/workspace">Go to workspace</Link></div>}</main></div></div>}
