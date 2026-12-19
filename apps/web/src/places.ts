type Row = Record<string,unknown>;
export type Point = {lat:number; lng:number; address:string};
type Town = [number,number,string,string];
const tiles = new Map<string,Promise<Town[]>>();

function tile(x:number,y:number){
  const key=x+'_'+((y+18)%12);
  let data=tiles.get(key);
  if(!data){
    data=fetch(import.meta.env.BASE_URL+'places/'+key+'.json').then(response=>{
      if(!response.ok)throw Error('Place data unavailable');
      return response.json() as Promise<Town[]>;
    }).catch(error=>{tiles.delete(key);throw error});
    tiles.set(key,data);
  }
  return data;
}

export function point(row:Row,prefix=''):Point|null{
  const a=row[prefix+'latitude']??row[prefix+'lat'];
  const b=row[prefix+'longitude']??row[prefix+'lng']??row[prefix+'lon'];
  if(![a,b].every(v=>typeof v==='number'||typeof v==='string'&&v.trim()))return null;
  const lat=Number(a),lng=Number(b);
  if(!(Math.abs(lat)<=90&&Math.abs(lng)<=180))return null;
  const address=[row[prefix+'address'],row[prefix+'location_name'],row[prefix+'formatted_address']]
    .find(v=>typeof v==='string'&&v.trim());
  return {lat,lng,address:String(address||'')};
}

// Search nearby settlements only. Never present a town centre as a street address.
export async function placeName({lat,lng,address}:Point){
  if(address)return address;
  const scale=Math.max(0.06,Math.cos(lat*Math.PI/180));
  const loads:Promise<Town[]>[]=[];
  for(let x=Math.max(-3,Math.floor((lat-.5)/30));x<=Math.min(2,Math.floor((lat+.5)/30));x++)
    for(let y=Math.floor((lng-.5/scale)/30);y<=Math.floor((lng+.5/scale)/30);y++)
      loads.push(tile(x,y));
  let best=50, label='Location unavailable';
  for(const towns of await Promise.all(loads)){
    for(const [a,b,name,country] of towns){
      const delta=Math.abs(b-lng);
      const km=111.2*Math.hypot(a-lat,Math.min(delta,360-delta)*scale);
      if(km<best){
        best=km;
        label=km<1?name+', '+country:'Near '+name+', '+country;
      }
    }
  }
  return label;
}

export function displayRow(row:Row){
  const result:Row={};
  for(const [key,value] of Object.entries(row)){
    const match=key.match(/^(.*_)?(latitude|longitude|lat|lng|lon)$/);
    if(!match){result[key]=value;continue}
    const prefix=match[1]||'';
    const location=point(row,prefix);
    if(location&&!location.address)result[prefix+'location_label']=location;
  }
  return result;
}
