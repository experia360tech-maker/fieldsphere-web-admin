import {useState} from 'react';
import {Check, MapPin, Navigation, Route} from 'lucide-react';

const route = 'M106 344 L205 307 Q215 303 211 293 L189 234 Q185 224 195 220 L345 164 Q355 160 359 170 L383 234 Q387 244 397 240 L492 205 Q502 201 498 191 L470 116';

const stops = [
  {name:'Lake Road', detail:'10:24 AM', icon:Check, distance:0},
  {name:'On the way', detail:'1.2 km left', icon:Navigation, distance:47},
  {name:'Park Street', detail:'Next visit', icon:MapPin, distance:100},
];

export function RoutePreview() {
  const [selected, select] = useState(1);
  const stop = stops[selected];
  return <figure className="route-preview" aria-label="Example field route from a completed visit to the next customer">
    <figcaption><Route size={20}/> Morning route <small>Interactive demo</small></figcaption>
    <svg viewBox="0 25 600 380" aria-hidden="true">
      <defs>
        <pattern id="streets" width="176" height="130" patternUnits="userSpaceOnUse" patternTransform="rotate(-20.5)">
          <rect width="176" height="130" fill="#fafaff"/>
          {Array.from({length:12},(_,i)=>
            <rect key={i} x={5+i%4*42} y={5+Math.floor(i/4)*40} width="38" height="36" rx="4" fill={i%3?'#e5e5fa':'#ededfc'}/>)}
        </pattern>
        <path id="trip" d={route}/>
        <path id="river" d="M-30 70C170 50 190 97 272 242S430 394 650 338"/>
      </defs>
      <rect width="600" height="460" fill="url(#streets)"/>
      <path fill="#bfebdf" d="M55 182l95-36 25 68-95 36zM405 303l110-41 27 74-110 41zM283 38l69-26 21 57-69 26z"/>
      <use href="#river" fill="none" stroke="white" strokeWidth="44"/>
      <use href="#river" fill="none" stroke="#afdafe" strokeWidth="35"/>
      <g fill="none" stroke="white" strokeWidth="13">
        <path d="M-10 387L620 152M102 -5L280 470M293 0L474 480M420 -20L600 460M-20 300L620 61M-10 115L610 -115"/>
        <use href="#trip"/>
      </g>
      <g fill="#515d76" fontSize="12" fontWeight="700" textAnchor="middle">
        <text x="106" y="382">Lake Road</text>
        <text x="470" y="79">Park Street</text>
        <text x="120" y="148" transform="rotate(-20 120 148)">City Park</text>
      </g>
      <use href="#trip" fill="none" stroke="#b2a5fb" strokeWidth="7" strokeDasharray="6 5"/>
      <path d={route} className="route-line" pathLength={100} style={{strokeDashoffset:100-stop.distance}} fill="none" stroke="#6246ed" strokeWidth="7" strokeLinecap="round"/>
      <circle cx="106" cy="344" r="12" fill="#009c81" stroke="white" strokeWidth="5"/>
      <circle cx="470" cy="116" r="12" fill="#6549ed" stroke="white" strokeWidth="5"/>
      <g className="route-marker" transform={['translate(106 344)','translate(300 181)','translate(470 116)'][selected]}
        style={{offsetPath:`path("${route}")`,offsetDistance:stop.distance+'%'}}>
        <circle className="route-pulse" r="39" fill="#6148f4" opacity=".18"/>
        <circle r="25" fill="#6045ec" stroke="white" strokeWidth="4"/>
        <Navigation x="-12" y="-12" color="white" fill="white" transform="rotate(24)"/>
      </g>
    </svg>
    <div className="route-controls" role="group" aria-label="Preview a route stage">
      {stops.map(({name,detail,icon:Icon},index)=>
        <button key={name} type="button" aria-pressed={selected===index} onClick={()=>select(index)}>
          <Icon size={17}/><span>{name}<small>{detail}</small></span>
        </button>)}
    </div>
  </figure>
}
