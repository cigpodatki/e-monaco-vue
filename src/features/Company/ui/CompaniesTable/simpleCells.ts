import type { Company } from '@/entities/Company'
import type { StatusTree } from '@/entities/Status'
import { getStatusColors } from '@/entities/Status'
import {
    declarationStatusLabels,
    type DeclarationStatus,
} from '@/entities/DeclarationStatus'
import type { ContactPerson } from '@/entities/ContactPerson'
import { formatDate, isOverdue } from '@/shared/lib/date'
import highlightCls from '@/shared/styles/highlight.module.scss'

// Above this many rows the table shows its heaviest cells as text, because
// building their dropdowns and date pickers freezes the browser.
export const SIMPLE_TABLE_ROWS = 500

export interface SimpleCell {
    text: string
    class?: string
    style?: Record<string, string>
    title?: string
}

const personName = (person: ContactPerson) =>
    person.phone ||
    [person.firstName, person.lastName].filter(Boolean).join(' ') ||
    person.email ||
    ''

const formatters: Record<
    string,
    (row: Company, statusTree: StatusTree) => SimpleCell
> = {
    nextContactDate: (row) => {
        const text = row.nextContactDate
            ? formatDate(new Date(row.nextContactDate))
            : ''
        return isOverdue(row.nextContactDate)
            ? {
                  text,
                  class: highlightCls.highlighted,
                  title: 'Data następnego kontaktu już minęła',
              }
            : { text }
    },
    owner: (row) => ({
        text: [row.owner?.firstName, row.owner?.lastName]
            .filter(Boolean)
            .join(' '),
    }),
    status: (row, statusTree) => {
        const status = statusTree.statuses.find((s) => s.code === row.status)
        const colors = getStatusColors(status?.code, status?.group)
        return {
            text: status?.label ?? row.status ?? '',
            style: colors
                ? { color: colors.color, backgroundColor: colors.bgColor }
                : undefined,
        }
    },
    municipality: (row) => ({ text: row.municipality?.name ?? '' }),
    declarationStatus: (row) => ({
        text:
            declarationStatusLabels[
                row.declarationStatus as DeclarationStatus
            ] ?? '',
    }),
    campaignId: (row) => ({ text: row.campaign_title ?? '' }),
    contactPersons: (row) => ({
        text: (row.contactPersons ?? []).map(personName).join(', '),
    }),
}

export const SIMPLE_COLUMNS = new Set(Object.keys(formatters))

export const getSimpleCell = (
    columnId: string,
    row: Company,
    statusTree: StatusTree,
): SimpleCell => formatters[columnId](row, statusTree)
