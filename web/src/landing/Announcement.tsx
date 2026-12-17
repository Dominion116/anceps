import { DottedArrow } from '../components/ButtonLink'
import { SOURCE_URL } from '../links'
import './Announcement.css'

export function Announcement() {
  return (
    <div className="announcement on-band">
      <a href={SOURCE_URL}>
        <span>
          Being built in the open for <strong>Cortensor Hackathon #5</strong>
        </span>
        <DottedArrow />
      </a>
    </div>
  )
}
