import Image from 'next/image';

export function HeroOceanBackdrop(){
 return (
  <div className="hero-ocean-backdrop" aria-hidden="true">
   <div className="hero-ocean-image-wrap">
    <Image
     src="/images/home-ocean-vessel-hero.jpg"
     alt=""
     fill
     priority
     sizes="(min-width: 1440px) 1312px, 100vw"
     className="hero-ocean-image"
    />
   </div>
   <div className="hero-ocean-scrim"/>
  </div>
 );
}
