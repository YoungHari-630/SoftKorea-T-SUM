import { useState } from 'react'

interface StoryImageProps {
  src: string
  alt: string
  title: string
}

// 등록 이미지가 있으면 표시하고, 파일이 빠졌을 때는 단순 SVG 삽화를 대신 그린다.
export default function StoryImage({ src, alt, title }: StoryImageProps) {
  const [failed, setFailed] = useState(false)
  return <div className="story-art" role="img" aria-label={alt}>
    {src && !failed ? <img src={src} alt={alt} onError={() => setFailed(true)} /> : <svg viewBox="0 0 720 400" aria-hidden="true" focusable="false">
      <rect width="720" height="400" rx="26" fill="#d8ecdf"/><circle cx="570" cy="75" r="36" fill="#ffd77b"/>
      <path d="M0 254Q170 190 340 255T720 235v165H0z" fill="#92bd88"/><path d="M0 303Q220 238 410 290t310-14v124H0z" fill="#6f9d70"/>
      <g transform="translate(75 125)"><path d="M45 125v90" stroke="#986b4c" strokeWidth="18"/><circle cx="45" cy="78" r="67" fill="#719c74"/></g>
      <g transform="translate(300 205)"><ellipse cx="42" cy="70" rx="45" ry="38" fill="#fffaf0"/><circle cx="26" cy="27" r="29" fill="#fffaf0"/><ellipse cx="14" cy="-5" rx="9" ry="30" fill="#fffaf0"/><ellipse cx="36" cy="-5" rx="9" ry="30" fill="#fffaf0"/><circle cx="17" cy="27" r="3"/><circle cx="36" cy="27" r="3"/></g>
      <g transform="translate(448 262)"><ellipse cx="40" cy="26" rx="38" ry="25" fill="#d6a86a" stroke="#557d61" strokeWidth="4"/><circle cx="81" cy="22" r="18" fill="#8bb58a"/><circle cx="86" cy="17" r="3" fill="#34453c"/></g>
      <text x="360" y="365" textAnchor="middle" fill="#fffdf7" fontSize="14" fontFamily="sans-serif">{title}</text>
    </svg>}
    <span className="art-caption">숲속 이야기</span>
  </div>
}
