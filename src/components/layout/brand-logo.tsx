export function BrandLogo({size=24,className}:{size?:number;className?:string}){
 return (
  <svg
   width={size}
   height={size}
   viewBox="0 0 48 48"
   fill="none"
   xmlns="http://www.w3.org/2000/svg"
   aria-hidden="true"
   className={className}
  >
   {/* Compass-star & maritime mast */}
   <circle cx="24" cy="11.5" r="3.5" stroke="currentColor" strokeWidth="2.6"/>
   <path d="M24 15.2V32.5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round"/>
   <path d="M16.5 21H31.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"/>
   {/* Anchor flukes styled like ship prow */}
   <path
    d="M12.5 26.5C13.6 32.2 18.2 35.5 24 35.5C29.8 35.5 34.4 32.2 35.5 26.5"
    stroke="currentColor"
    strokeWidth="2.8"
    strokeLinecap="round"
   />
   <path d="M10.5 28.5L12.5 25.5L15.8 27.6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
   <path d="M37.5 28.5L35.5 25.5L32.2 27.6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
   {/* Twin ocean waves */}
   <path
    d="M7 39.8C10.2 37.6 13.4 37.6 16.5 39.8C19.6 42 22.8 42 26 39.8C29.2 37.6 32.4 37.6 35.5 39.8C37.5 41.2 39.3 41.6 41 41.2"
    stroke="currentColor"
    strokeOpacity="0.88"
    strokeWidth="2.4"
    strokeLinecap="round"
   />
  </svg>
 );
}
