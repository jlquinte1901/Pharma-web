import { groupPublicHours } from '@/areas/customer/model/discovery/format'
import type { PublicBranchHour } from '@/areas/customer/model/discovery/types'

export function HoursTable({ hours }: { hours: PublicBranchHour[] }) {
  const days = groupPublicHours(hours)

  return (
    <table className="w-full text-sm">
      <caption className="sr-only">Opening hours by day</caption>
      <tbody>
        {days.map((day) => (
          <tr key={day.day} className="border-b last:border-0">
            <th scope="row" className="py-1.5 pr-3 text-left font-medium">
              {day.label}
            </th>
            <td className="py-1.5 text-right text-muted-foreground">
              {day.shifts.length > 0 ? day.shifts.join(', ') : 'Closed'}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
