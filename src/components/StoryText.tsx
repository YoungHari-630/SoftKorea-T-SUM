interface StoryTextProps {
  paragraphs: string[]
}

// 장면의 문장을 문단별로 나누어 읽기 편하게 표시한다.
export default function StoryText({ paragraphs }: StoryTextProps) {
  return <div className="story-text">{paragraphs.map((paragraph, index) => <p key={`${index}-${paragraph}`}>{paragraph}</p>)}</div>
}
