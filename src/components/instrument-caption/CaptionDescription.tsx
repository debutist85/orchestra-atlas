import { useId, type ReactNode, type Ref } from 'react'
import { descriptionMotion } from './description-geometry'
import './caption-description.css'

export type CaptionDescriptionContent = {
  id: string
  family?: string
  copy?: string
  credits?: ReactNode
}

export function CaptionDescription({ content, heading, region, outline, strokeGap, bookGap }: {
  content: CaptionDescriptionContent
  heading: string
  region: Ref<HTMLElement>
  outline: Ref<SVGCircleElement>
  strokeGap: Ref<SVGRectElement>
  bookGap: Ref<SVGCircleElement>
}) {
  const shape = useId()
  const mask = useId()
  return <>
    <svg className="caption-description-outline" width="1" height="1" aria-hidden="true">
      <defs>
        <circle id={shape} ref={outline} r={0} />
        <mask id={mask} maskContentUnits="userSpaceOnUse">
          <use href={`#${shape}`} fill="white" stroke="white" strokeWidth={4} />
          <rect ref={strokeGap} fill="black" />
          <circle ref={bookGap} fill="black" />
        </mask>
      </defs>
      <use className="caption-description-fill" href={`#${shape}`} fill="#08090a" fillOpacity={descriptionMotion.backgroundOpacity} />
      <use href={`#${shape}`} fill="none" stroke="white" strokeWidth={descriptionMotion.outlineWidth} mask={`url(#${mask})`} />
    </svg>
    <section ref={region} id={content.id} className="caption-description-content" aria-labelledby={heading} inert>
      {content.family && <p className="caption-description-family">{content.family}</p>}
      {content.copy && <div className="caption-description-copy" tabIndex={-1}><p>{content.copy}</p></div>}
      {content.credits}
    </section>
  </>
}
