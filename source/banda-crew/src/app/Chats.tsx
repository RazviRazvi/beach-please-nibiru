import { matchesOf, useMe } from '../lib/store'
import { useT } from '../lib/i18n'
import { TopBar } from '../components/ui'
import { ChatList } from './People'

export default function Chats() {
  const t = useT()
  const { me, w } = useMe()
  if (!me) return null
  return (
    <div>
      <TopBar title={t('Chats', 'Conversații')} back />
      <ChatList matches={matchesOf(me.id, w)} />
    </div>
  )
}
