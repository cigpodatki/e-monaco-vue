import type { Company } from '@/entities/Company'
import type { User } from '@/entities/User'

/**
 * Opens a printable savings offer for one company in a new tab and starts
 * the browser print dialog – the user picks "Zapisz jako PDF".
 * No extra dependencies; all figures come from the company row.
 */

const zl = (value?: number | null) =>
    `${Math.round(Number(value) || 0).toLocaleString('pl-PL')} zł`

const esc = (value: unknown) =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')

export function buildOfferHtml(company: Company, user?: User | null): string {
    const tractors = Number(company.tractorAmount) || 0
    const trailers = Number(company.trailerAmount) || 0
    const others = Number(company.otherAmount) || 0
    const theirs = Number(company.theirstaxes) || 0
    const ours = Number(company.ourtaxes) || 0
    const savings = Number(company.frugality) || theirs - ours
    const year = company.year ?? new Date().getFullYear()
    const today = new Date().toLocaleDateString('pl-PL')
    const municipality = company.municipality?.name ?? '–'

    const rows = [
        tractors && {
            label: 'Ciągniki siodłowe',
            count: tractors,
            rate: company.tractor,
        },
        trailers && {
            label: 'Naczepy',
            count: trailers,
            rate: company.trailer,
        },
        others && { label: 'Pozostałe pojazdy', count: others, rate: null },
    ].filter(Boolean) as {
        label: string
        count: number
        rate?: number | null
    }[]

    const contactName = user
        ? `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim()
        : ''

    return `<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="utf-8">
<title>Oferta – ${esc(company.name)}</title>
<style>
  @page { size: A4; margin: 18mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #1d1d1f; font-size: 11.5pt; line-height: 1.45; margin: 0; }
  .wrap { max-width: 760px; margin: 0 auto; padding: 24px; }
  header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #6b46fe; padding-bottom: 12px; margin-bottom: 24px; }
  .brand { font-size: 20pt; font-weight: 700; color: #6b46fe; }
  .muted { color: #6b6b6b; font-size: 10pt; }
  h1 { font-size: 16pt; margin: 0 0 4px; }
  table { width: 100%; border-collapse: collapse; margin: 16px 0; }
  th, td { padding: 8px 10px; border-bottom: 1px solid #e3e3e3; text-align: left; }
  th { background: #f4f2ff; font-weight: 600; }
  td.num, th.num { text-align: right; white-space: nowrap; }
  .totals td { font-weight: 600; }
  .savings { margin: 24px 0; padding: 18px 20px; border-radius: 10px; background: #eef9f1; border: 1px solid #b9e5c6; }
  .savings .value { font-size: 22pt; font-weight: 700; color: #1e7a46; }
  footer { margin-top: 32px; padding-top: 12px; border-top: 1px solid #e3e3e3; }
  @media print { .wrap { padding: 0; } .noprint { display: none; } }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div>
      <div class="brand">CIG</div>
      <div class="muted">www.cig-podatek.pl</div>
    </div>
    <div class="muted" style="text-align:right">Data: ${esc(today)}</div>
  </header>

  <h1>Wyliczenie oszczędności na podatku od środków transportowych</h1>
  <div><b>${esc(company.name)}</b>${company.nip ? ` · NIP ${esc(company.nip)}` : ''}</div>
  <div class="muted">Gmina: ${esc(municipality)} · stawki z roku ${esc(year)}</div>

  <table>
    <thead>
      <tr><th>Pojazdy</th><th class="num">Liczba</th><th class="num">Stawka gminy / szt.</th><th class="num">Podatek obecnie</th></tr>
    </thead>
    <tbody>
      ${rows
          .map(
              (r) => `<tr>
        <td>${esc(r.label)}</td>
        <td class="num">${r.count}</td>
        <td class="num">${r.rate ? zl(r.rate) : '–'}</td>
        <td class="num">${r.rate ? zl(r.rate * r.count) : '–'}</td>
      </tr>`,
          )
          .join('')}
      <tr class="totals"><td colspan="3">Podatek rocznie – obecnie</td><td class="num">${zl(theirs)}</td></tr>
      <tr class="totals"><td colspan="3">Podatek rocznie – z CIG</td><td class="num">${zl(ours)}</td></tr>
    </tbody>
  </table>

  <div class="savings">
    <div>Szacowana oszczędność rocznie</div>
    <div class="value">${zl(savings)}</div>
  </div>

  <p class="muted">
    Wyliczenie ma charakter szacunkowy i opiera się na liczbie pojazdów oraz stawkach
    podatku obowiązujących w gminie ${esc(municipality)} w roku ${esc(year)}.
    Ostateczna kwota zależy od parametrów konkretnych pojazdów.
  </p>

  <footer>
    ${contactName ? `<div><b>${esc(contactName)}</b></div>` : ''}
    ${user?.email ? `<div>${esc(user.email)}</div>` : ''}
    <div class="muted">CIG · www.cig-podatek.pl</div>
  </footer>

  <p class="noprint muted" style="margin-top:24px">Aby zapisać jako PDF, wybierz w oknie drukowania „Zapisz jako PDF”.</p>
</div>
<script>window.addEventListener('load', function () { setTimeout(function () { window.print() }, 300) })</script>
</body>
</html>`
}

export function printOffer(company: Company, user?: User | null): boolean {
    const win = window.open('', '_blank')
    if (!win) return false
    win.document.open()
    win.document.write(buildOfferHtml(company, user))
    win.document.close()
    return true
}
