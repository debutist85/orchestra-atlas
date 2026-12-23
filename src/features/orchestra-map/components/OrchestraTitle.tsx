import './orchestra-title.css'

function TitleWords() {
  return <>
    <span className="map-identity-orchestra block whitespace-nowrap">Orchestra</span>{' '}
    <span className="map-identity-atlas relative left-[0.12em] mt-[-0.12em] block text-[0.82em] leading-[0.9] font-normal text-inherit uppercase whitespace-nowrap opacity-82">Atlas</span>
  </>
}

export function OrchestraTitle() {
  return <>
    <span className="map-identity-shade pointer-events-none absolute inset-0 z-0 text-transparent select-none" aria-hidden="true"><TitleWords /></span>
    <span className="map-identity-ink relative z-[1] mix-blend-screen"><TitleWords /></span>
  </>
}
