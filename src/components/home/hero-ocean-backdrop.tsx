'use client';

import {useEffect,useRef} from 'react';

// Source clip (#45612) is filmed in native slow motion; 0.85x keeps ~25fps silky smoothness.
const SLOW_PLAYBACK_RATE=0.85;

export function HeroOceanBackdrop(){
 const videoRef=useRef<HTMLVideoElement>(null);

 useEffect(()=>{
  const video=videoRef.current;
  if(!video)return;

  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const applyRate=()=>{
   video.defaultPlaybackRate=SLOW_PLAYBACK_RATE;
   video.playbackRate=SLOW_PLAYBACK_RATE;
  };
  applyRate();

  if(reduced){
   video.pause();
   return;
  }

  const tryPlay=()=>{
   applyRate();
   void video.play().then(applyRate).catch(()=>{
    // Ignore browser autoplay rejection; poster remains visible.
   });
  };

  tryPlay();

  const observer=new IntersectionObserver(
   (entries)=>{
    const visible=entries[0]?.isIntersecting??true;
    if(visible)tryPlay();
    else video.pause();
   },
   {threshold:0.05},
  );
  observer.observe(video);

  return ()=>{
   observer.disconnect();
  };
 },[]);

 return (
  <div className="hero-ocean-backdrop" aria-hidden="true">
   <div className="hero-ocean-media">
    <video
     ref={videoRef}
     className="hero-ocean-video"
     autoPlay
     muted
     loop
     playsInline
     preload="auto"
     poster="/images/hero-ocean-poster.jpg"
     onLoadedMetadata={(e)=>{
      e.currentTarget.defaultPlaybackRate=SLOW_PLAYBACK_RATE;
      e.currentTarget.playbackRate=SLOW_PLAYBACK_RATE;
     }}
     onPlay={(e)=>{
      e.currentTarget.playbackRate=SLOW_PLAYBACK_RATE;
     }}
     onCanPlay={(e)=>{
      e.currentTarget.playbackRate=SLOW_PLAYBACK_RATE;
     }}
    >
     <source src="/videos/hero-ocean.mp4" type="video/mp4"/>
    </video>
    <div className="hero-ocean-tint"/>
   </div>
   <div className="hero-ocean-scrim"/>
  </div>
 );
}
