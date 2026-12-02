interface TheaterCurtainProps {
  open: boolean
}

/** 이미지 에셋만 교체해 다른 이야기에서도 쓸 수 있는 양쪽 무대 커튼이다. */
export default function TheaterCurtain({ open }: TheaterCurtainProps) {
  return (
    <div className={`theater-curtains${open ? ' is-open' : ''}`} aria-hidden="true">
      <img className="theater-curtain theater-curtain--left" src="/images/theater/curtain-left.svg" alt="" />
      <img className="theater-curtain theater-curtain--right" src="/images/theater/curtain-right.svg" alt="" />
    </div>
  )
}
