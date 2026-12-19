export function shiftTimes(values:Record<string,string>){
  const minutes=(time:string)=>{
    const [h,m]=time.split(':').map(Number);
    return h*60+m;
  };
  const {start,end}=values;
  const ready=!!(start&&end);
  const duration=ready?(minutes(end)-minutes(start)+1440)%1440:0;
  const full=Number(values.full_minutes||duration);
  const half=Number(values.half_minutes||Math.floor(full/2));
  const error=!ready?'':duration<2?'Choose a shift lasting at least two minutes.':
    full<2||full>duration?'Full-day hours cannot exceed the shift length and must be at least two minutes.':
    half<1||half>=full?'Half-day hours must be positive and less than full-day hours.':'';
  return {duration,full,half,ready,overnight:ready&&end<start,error};
}
