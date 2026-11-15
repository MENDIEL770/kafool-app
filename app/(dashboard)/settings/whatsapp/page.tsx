import { MessageCircle, Smartphone } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getWhatsappSettings } from '@/lib/whatsapp-settings'
import { whatsappSenderNumber } from '@/lib/whatsapp'
import WaMessagesEditor from './WaMessagesEditor'

export const dynamic = 'force-dynamic'

// Messages go out automatically from Kafool's shared number — managers only
// choose / edit the wording.
export default async function OrgWhatsAppPage() {
  const supabase = await createClient()
  const { featureEnabled } = await getWhatsappSettings(supabase)

  if (!featureEnabled) {
    return (
      <div className="max-w-2xl mx-auto" dir="rtl">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center space-y-3">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center"><MessageCircle className="w-7 h-7" /></div>
          <h1 className="text-xl font-black text-gray-900">הודעות וואטסאפ — בקרוב</h1>
          <p className="text-sm text-gray-500">השליחה מושהית כרגע. תודה על הסבלנות!</p>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5" dir="rtl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <span className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center"><MessageCircle className="w-5 h-5" /></span>
          הודעות וואטסאפ
        </h1>
        <p className="text-sm text-gray-500 mt-1">תודה לתורם, הודעה להעברה לחברים, עדכון לשגריר והודעה על תרומה שנכשלה — נשלחות אוטומטית בכל קמפיין.</p>
      </div>

      <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4 flex items-start gap-3">
        <Smartphone className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
        <div className="text-sm text-gray-700 leading-relaxed">
          ההודעות נשלחות ממספר הוואטסאפ של כפול, <b dir="ltr">{whatsappSenderNumber()}</b>. אין צורך לחבר מספר משלכם.
          <div className="text-xs text-gray-500 mt-1">תורם שאין לו וואטסאפ (למשל טלפון כשר) יקבל את אותה הודעה ב-SMS.</div>
        </div>
      </div>

      <WaMessagesEditor />
    </div>
  )
}
