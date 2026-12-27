import { $api } from '@/shared/api/api'

// graphic: the designed mail; simple: looks like one typed by hand
export type OfferTemplate = 'graphic' | 'simple'

export interface OfferIssue {
    // error: can't be sent; confirm: has to be ticked on purpose
    level: 'error' | 'confirm' | 'info'
    text: string
}

export interface OfferPreview {
    companyId: string
    companyName: string
    email: string | null
    issues: OfferIssue[]
    subject?: string
    html?: string
    total?: number
    fees?: { activation: number; office: number; base: number }
    version?: string
    // The simple mail; the API recognises the template by its version
    simple?: { html: string; version: string }
}

export interface OffersPreview {
    configured: boolean
    testEmail: string
    images: { cid: string; mimeType: string; content: string }[]
    offers: OfferPreview[]
}

export interface OfferResult {
    companyId: string
    status: 'sent' | 'failed' | 'unknown'
    error?: string
}

// Same limit as in the API.
export const MAX_OFFERS = 50

export const fetchOffersPreview = async (companyIds: string[]) =>
    (await $api.post<OffersPreview>('/offers/preview', { companyIds })).data

// One lead per request: progress is visible and no request runs for minutes.
export const sendOffer = async (companyId: string, version: string) =>
    (
        await $api.post<OfferResult[]>('/offers/send', {
            offers: [{ companyId, version }],
        })
    ).data[0]

export const sendTestOffer = async (
    companyId: string,
    template: OfferTemplate,
) =>
    (
        await $api.post<{ email: string }>('/offers/test', {
            companyId,
            template,
        })
    ).data

/** Mail clients read images by cid:, a browser needs data: URLs. */
export const withImages = (html: string, images: OffersPreview['images']) =>
    images.reduce(
        (result, { cid, mimeType, content }) =>
            result
                .split(`src="cid:${cid}"`)
                .join(`src="data:${mimeType};base64,${content}"`),
        html,
    )
