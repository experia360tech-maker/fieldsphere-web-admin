import {useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react';
import {Eye,EyeOff,KeyRound,LogOut,Settings2,X} from 'lucide-react';
import {ApiError,request} from '@fieldsphere/api-client';
import './account.css';

type Account={name:string;email:string;role:string};
type Actions={onSettings:()=>void;onSignOut:()=>void};

export function AccountMenu({name,email,role,onSettings,onSignOut}:Account&Actions){
  const [open,setOpen]=useState(false);
  const root=useRef<HTMLDivElement>(null);
  const toggle=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    if(!open)return;
    function outside(e:Event){
      if(!root.current?.contains(e.target as Node))setOpen(false);
    }
    function escape(e:KeyboardEvent){
      if(e.key==='Escape'){setOpen(false);toggle.current?.focus()}
    }
    document.addEventListener('pointerdown',outside);
    document.addEventListener('focusin',outside);
    document.addEventListener('keydown',escape);
    return ()=>{
      document.removeEventListener('pointerdown',outside);
      document.removeEventListener('focusin',outside);
      document.removeEventListener('keydown',escape);
    };
  },[open]);
  function choose(action:()=>void){
    setOpen(false);
    toggle.current?.focus();
    action();
  }
  return <div className="fs-account" ref={root}>
    <button type="button" className="fs-user-avatar" ref={toggle} aria-label="Account menu"
      aria-expanded={open} aria-controls={open?'account-actions':undefined} onClick={()=>setOpen(!open)}>
      {name.slice(0,1).toUpperCase()}
    </button>
    {open&&<div id="account-actions" className="fs-account-menu">
      <div><strong>{name}</strong><small>{email||role}</small></div>
      <button onClick={()=>choose(onSettings)}><Settings2 size={17}/>Profile &amp; Settings</button>
      <button onClick={()=>choose(onSignOut)}><LogOut size={17}/>Sign out</button>
    </div>}
  </div>;
}

function Modal({title,busy,onClose,children}:{title:string;busy:boolean;onClose:()=>void;children:ReactNode}){
  const modal=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=modal.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog className="fs-account-dialog" ref={modal} aria-labelledby="account-title"
    onCancel={e=>{e.preventDefault();if(!busy)onClose()}}>
    <header><h2 id="account-title">{title}</h2>
      <button className="fs-iconbutton" disabled={busy} aria-label="Close" onClick={onClose}><X size={18}/></button>
    </header>
    {children}
  </dialog>;
}

export function SignOutDialog({onClose,onConfirm}:{onClose:()=>void;onConfirm:()=>Promise<void>}){
  const [busy,setBusy]=useState(false);
  return <Modal title="Sign out?" busy={busy} onClose={onClose}>
    <p>Are you sure you want to sign out of FieldSphere?</p>
    <footer>
      <button className="fs-btn fs-secondary" disabled={busy} onClick={onClose}>Cancel</button>
      <button className="fs-btn fs-primary" disabled={busy} onClick={()=>{setBusy(true);void onConfirm()}}>
        <LogOut size={16}/>{busy?'Signing out…':'Sign out'}
      </button>
    </footer>
  </Modal>;
}

const labels={current_password:'Current password',password:'New password',password_confirmation:'Confirm new password'};
type Field=keyof typeof labels;
type Errors=Partial<Record<Field,string>>;
const fields=Object.keys(labels) as Field[];

function PasswordInput({field,error,clear}:{field:Field;error?:string;clear:()=>void}){
  const [visible,setVisible]=useState(false);
  const id='account-'+field;
  return <div className="fs-password fs-field">
    <label htmlFor={id}>{labels[field]}</label>
    <div>
      <input id={id} name={field} type={visible?'text':'password'} required
        autoComplete={field==='current_password'?'current-password':'new-password'}
        aria-invalid={!!error} aria-describedby={error?id+'-error':undefined} onChange={clear}/>
      <button type="button" aria-controls={id} aria-label={(visible?'Hide ':'Show ')+labels[field].toLowerCase()}
        onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button>
    </div>
    {error&&<small id={id+'-error'} role="alert">{error}</small>}
  </div>;
}

export function ProfileSettings({name,email,role,onClose,onChanged}:Account&{onClose:()=>void;onChanged:()=>void}){
  const [busy,setBusy]=useState(false);
  const [errors,setErrors]=useState<Errors>({});
  const [notice,setNotice]=useState('');
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(busy)return;
    const form=event.currentTarget;
    const data=new FormData(form);
    const current=String(data.get('current_password')??'');
    const password=String(data.get('password')??'');
    const confirmation=String(data.get('password_confirmation')??'');
    const issues:Errors={};
    if(!current)issues.current_password='Enter your current password.';
    if(Array.from(password).length<8)issues.password='Use at least 8 characters.';
    else if(new TextEncoder().encode(password).length>72)issues.password='Use at most 72 bytes. Some characters use more than one byte.';
    else if(password===current)issues.password='Choose a different password from your current one.';
    if(!confirmation||confirmation!==password)issues.password_confirmation='Enter the same new password in both fields.';
    setNotice('');setErrors(issues);
    if(Object.keys(issues).length)return;
    setBusy(true);
    try{
      await request('/change-password','PATCH',{current_password:current,password,password_confirmation:confirmation});
      form.reset();
      onChanged();
    }catch(e){
      if(e instanceof ApiError&&e.status===422){
        for(const key of fields)if(e.fields[key]?.length)issues[key]=e.fields[key].join(' ');
        if(Object.keys(issues).length)setErrors({...issues});
        else setNotice(e.message);
      }else if(e instanceof ApiError&&e.status===429)setNotice('Too many attempts. Wait a few minutes before trying again.');
      else if(e instanceof ApiError&&e.status===403)setNotice('Your account cannot change its password. Contact your administrator.');
      else setNotice('We couldn’t confirm the password change. Check your connection and try signing in again.');
      setBusy(false);
    }
  }
  return <Modal title="Profile & Settings" busy={busy} onClose={onClose}>
    <div className="fs-account-summary"><strong>{name} · {role}</strong><small>{email}</small></div>
    <h3><KeyRound size={18}/>Change password</h3>
    <p>Use at least 8 characters. Changing your password signs you out on all devices.</p>
    <form onSubmit={submit} noValidate>
      <fieldset disabled={busy}>
        {fields.map(field=><PasswordInput key={field} field={field} error={errors[field]}
          clear={()=>{setNotice('');setErrors(old=>({...old,[field]:undefined,...(field==='password'?{password_confirmation:undefined}:{})}))}}/>)}
        {notice&&<div className="fs-error" role="alert">{notice}</div>}
        <footer>
          <button type="button" className="fs-btn fs-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="fs-btn fs-primary">{busy?'Updating…':'Change password'}</button>
        </footer>
      </fieldset>
    </form>
  </Modal>;
}
