import {Check, MapPin, Navigation} from 'lucide-react';

const route = 'M106 344 L205 307 Q215 303 211 293 L189 234 Q185 224 195 220 L345 164 Q355 160 359 170 L383 234 Q387 244 397 240 L492 205 Q502 201 498 191 L470 116';

export function RoutePreview() {
  return <figure className="route-preview" aria-label="Example field route from a completed visit to the next customer">
    <svg viewBox="0 0 600 460" aria-hidden="true">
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
      <use href="#trip" fill="none" stroke="#b2a5fb" strokeWidth="7" strokeDasharray="6 5"/>
      <use href="#trip" className="route-line" fill="none" stroke="#6246ed" strokeWidth="7" strokeLinecap="round"/>
      <circle cx="106" cy="344" r="12" fill="#009c81" stroke="white" strokeWidth="5"/>
      <circle cx="470" cy="116" r="12" fill="#6549ed" stroke="white" strokeWidth="5"/>
      <g transform="translate(300 181)">
        <circle className="route-pulse" r="39" fill="#6148f4" opacity=".18"/>
        <circle r="25" fill="#6045ec" stroke="white" strokeWidth="4"/>
        <Navigation x="-12" y="-12" color="white" fill="white" transform="rotate(24)"/>
      </g>
    </svg>
    <div className="route-stop"><Check/><div>Visit complete<small>10:24 AM</small></div></div>
    <div className="route-stop next"><MapPin/><div>Next visit<small>1.2 km away</small></div></div>
  </figure>
}
