'use client';

import {useEffect,useRef,useState,type ReactNode} from 'react';
import {animate,motion,useInView,useReducedMotion} from 'motion/react';

export function FadeInView({
 children,
 className,
 delay=0,
 y=18,
}:{
 children:ReactNode;
 className?:string;
 delay?:number;
 y?:number;
}){
 const reduced=useReducedMotion();
 if(reduced)return <div className={className}>{children}</div>;
 return (
  <motion.div
   className={className}
   initial={{opacity:0,y}}
   whileInView={{opacity:1,y:0}}
   viewport={{once:true,amount:'some'}}
   transition={{duration:0.48,delay,ease:[0.22,1,0.36,1]}}
  >
   {children}
  </motion.div>
 );
}

export function StaggerContainer({
 children,
 className,
 stagger=0.055,
}:{
 children:ReactNode;
 className?:string;
 stagger?:number;
}){
 const reduced=useReducedMotion();
 if(reduced)return <div className={className}>{children}</div>;
 return (
  <motion.div
   className={className}
   initial="hidden"
   whileInView="visible"
   viewport={{once:true,amount:'some'}}
   variants={{
    hidden:{},
    visible:{transition:{staggerChildren:stagger}},
   }}
  >
   {children}
  </motion.div>
 );
}

export function StaggerItem({
 children,
 className,
}:{
 children:ReactNode;
 className?:string;
}){
 const reduced=useReducedMotion();
 if(reduced)return <div className={className}>{children}</div>;
 return (
  <motion.div
   className={className}
   variants={{
    hidden:{opacity:0,y:16},
    visible:{opacity:1,y:0,transition:{duration:0.42,ease:[0.22,1,0.36,1]}},
   }}
  >
   {children}
  </motion.div>
 );
}

export function AnimatedNumber({
 value,
 locale='vi',
 maximumFractionDigits=0,
 minimumFractionDigits=0,
 prefix='',
 suffix='',
}:{
 value:number;
 locale?:'vi'|'en';
 maximumFractionDigits?:number;
 minimumFractionDigits?:number;
 prefix?:string;
 suffix?:string;
}){
 const ref=useRef<HTMLSpanElement>(null);
 const inView=useInView(ref,{once:true,amount:'some'});
 const reduced=useReducedMotion();
 const [display,setDisplay]=useState<number>(value);
 const hasAnimated=useRef(false);

 useEffect(()=>{
  if(reduced||!inView||hasAnimated.current)return;
  hasAnimated.current=true;
  const controls=animate(0,value,{
   duration:0.9,
   ease:[0.16,1,0.3,1],
   onUpdate:(latest)=>setDisplay(latest),
  });
  return ()=>controls.stop();
 },[inView,reduced,value]);

 const formatted=new Intl.NumberFormat(locale==='vi'?'vi-VN':'en-US',{
  maximumFractionDigits,
  minimumFractionDigits,
 }).format(display);

 return <span ref={ref} className="tabular-nums">{prefix}{formatted}{suffix}</span>;
}
