/** Backend-only client: no fixture, cache, or mock data fallback. */
const BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'https://recolor-camping-crisping.ngrok-free.dev').replace(/\/+$/, '');
export const API_BASE = BASE_URL.endsWith('/api/v1') ? BASE_URL : BASE_URL + '/api/v1';
const TOKEN_KEY = 'fieldsphere.session';
export type ApiObject = Record<string, unknown>;
export class ApiError extends Error {
  constructor(public status: number, message: string, public fields: Record<string, string[]> = {}) {super(message);this.name = 'ApiError';}
}
export function getToken(): string {try{return sessionStorage.getItem(TOKEN_KEY) || '';}catch{return '';}}
export function setToken(value:string) {try {if(value)sessionStorage.setItem(TOKEN_KEY,value);else sessionStorage.removeItem(TOKEN_KEY);}catch{}}
export function hasToken(){return Boolean(getToken());}
function appendForm(form:FormData,key:string,val:unknown):void {
  if(val===undefined||val===null||val==='')return;
  if(val instanceof Blob){form.append(key,val);return;}
  if(Array.isArray(val)){val.forEach((v,i)=>appendForm(form,`${key}[${i}]`,v));return;}
  if(typeof val==='object'){Object.entries(val as ApiObject).forEach(([k,v])=>appendForm(form,`${key}[${k}]`,v));return;}
  form.append(key,String(val));
}
export async function request(path:string,method='GET',body?:unknown,download=false,signal?:AbortSignal):Promise<unknown>{
  if(!path.startsWith('/')||path.startsWith('//'))throw new Error('Invalid API endpoint');
  const token=path==='/companies/register'?'':getToken();
  const headers:Record<string,string>={Accept:'application/json','ngrok-skip-browser-warning':'true'};
  if(token)headers.Authorization=`Bearer ${token}`;
  let payload:BodyInit|undefined;
  if(body instanceof FormData)payload=body;
  else if(body!==undefined){headers['Content-Type']='application/json';payload=JSON.stringify(body);}
  let response:Response;
  try{response=await fetch(API_BASE+path,{method,headers,body:payload,cache:'no-store',signal,credentials:'omit'});}
  catch(e){if(e instanceof DOMException&&e.name==='AbortError')throw e;throw new ApiError(0,'Cannot reach the Laravel backend. Check the ngrok tunnel and browser CORS access.');}
  if(response.status===403&&token&&path!=='/me/permissions')window.dispatchEvent(new Event('fieldsphere:refresh-access'));
  if(response.status===401&&token){setToken('');window.dispatchEvent(new Event('fieldsphere:expired'));}
  if(!response.ok){
    const d=await response.json().catch(()=>({})) as ApiObject;
    const raw=d.errors && typeof d.errors==='object' ? d.errors as Record<string,unknown> : {};
    const fields=Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,Array.isArray(v)?v.map(String):[String(v)]]));
    throw new ApiError(response.status,String(d.message || (response.status===403?'Not permitted for this account':response.status===404?'Record not found':`API error (${response.status})`)),fields);
  }
  if(download){const blob=await response.blob();return {blob,filename:response.headers.get('content-disposition')?.match(/filename\*?=(?:UTF-8''|\")?([^;\"]+)/i)?.[1] || ''};}
  if(response.status===204)return null;
  const text=await response.text();if(!text)return null;
  try{return JSON.parse(text);}catch{throw new ApiError(response.status,'Backend returned a non-JSON response instead of API data.');}
}
export function toFormData(values:ApiObject,files:Record<string,File>):FormData {const data=new FormData();Object.entries(values).forEach(([k,v])=>appendForm(data,k,v));Object.entries(files).forEach(([k,v])=>data.append(k,v));return data;}
export async function login(email:string,password:string){const result=await request('/login','POST',{email,password,device_name:'FieldSphere web'});const v=result as ApiObject;if(!v || typeof v.token!=='string')throw new ApiError(502,'Login response has no bearer token');setToken(v.token);return v.user as ApiObject;}
export async function logout(){try{if(hasToken())await request('/logout','POST');}finally{setToken('');}}
